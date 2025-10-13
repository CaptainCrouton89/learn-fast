"use client";

import { AssemblyAIClient, ConnectionParams } from "@/lib/speech-to-text/assembly-ai-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

// Extend Window interface for webkit compatibility
declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

interface SpeechToTextState {
  isRecording: boolean;
  isConnecting: boolean;
  isFinalizing: boolean;
  transcriptionError: Error | null;
  isSupported: boolean;
}

interface AudioResources {
  mediaStream: MediaStream | null;
  audioContext: AudioContext | null;
  assemblyClient: AssemblyAIClient | null;
  processorNode: ScriptProcessorNode | null;
}

const CONNECTION_PARAMS: ConnectionParams = {
  sampleRate: 16000,
  formatTurns: true,
  endOfTurnConfidenceThreshold: 0.7,
  minEndOfTurnSilenceWhenConfident: 160,
  maxTurnSilence: 2400,
  language: "en"
};

/**
 * Custom hook for real-time speech-to-text transcription using AssemblyAI
 *
 * @param onTranscription - Callback function called with transcribed text
 * @returns Object containing state and control functions
 */
export function useSpeechToText(onTranscription: (text: string) => void) {
  const [state, setState] = useState<SpeechToTextState>({
    isRecording: false,
    isConnecting: false,
    isFinalizing: false,
    transcriptionError: null,
    isSupported: false
  });

  const resourcesRef = useRef<AudioResources>({
    mediaStream: null,
    audioContext: null,
    assemblyClient: null,
    processorNode: null
  });

  // Check browser support on mount
  useEffect(() => {
    const checkSupport = () => {
      const hasMediaDevices = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
      const hasWebAudio = !!(window.AudioContext || window.webkitAudioContext);
      const hasWebSocket = !!window.WebSocket;

      return hasMediaDevices && hasWebAudio && hasWebSocket;
    };

    setState(prev => ({
      ...prev,
      isSupported: checkSupport()
    }));
  }, []);

  const cleanupResources = useCallback(async () => {
    const resources = resourcesRef.current;

    try {
      // Stop media stream tracks
      if (resources.mediaStream) {
        resources.mediaStream.getTracks().forEach(track => track.stop());
        resources.mediaStream = null;
      }

      // Disconnect audio processor
      if (resources.processorNode) {
        resources.processorNode.disconnect();
        resources.processorNode = null;
      }

      // Close audio context
      if (resources.audioContext && resources.audioContext.state !== 'closed') {
        await resources.audioContext.close();
        resources.audioContext = null;
      }

      // Disconnect AssemblyAI client
      if (resources.assemblyClient) {
        await resources.assemblyClient.disconnect();
        resources.assemblyClient = null;
      }
    } catch (error) {
      console.error('Error during resource cleanup:', error);
    }
  }, []);

  const handleError = useCallback((error: Error, userMessage: string) => {
    console.error('Speech-to-text error:', error);

    setState(prev => ({
      ...prev,
      isRecording: false,
      isConnecting: false,
      transcriptionError: error
    }));

    cleanupResources();
    toast.error(userMessage);
  }, [cleanupResources]);

  const convertFloat32ToInt16 = useCallback((float32Array: Float32Array): Int16Array => {
    const int16Array = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      // Clamp to [-1, 1] range and convert to 16-bit PCM
      const clamped = Math.max(-1, Math.min(1, float32Array[i]));
      int16Array[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7FFF;
    }
    return int16Array;
  }, []);

  const setupAudioProcessing = useCallback(async (mediaStream: MediaStream): Promise<void> => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    const audioContext = new AudioContextClass({
      sampleRate: CONNECTION_PARAMS.sampleRate
    });

    const source = audioContext.createMediaStreamSource(mediaStream);

    // Use ScriptProcessorNode for broader browser compatibility
    const bufferSize = 4096;
    const processorNode = audioContext.createScriptProcessor(bufferSize, 1, 1);

    processorNode.onaudioprocess = (event) => {
      const inputBuffer = event.inputBuffer.getChannelData(0);
      const int16Data = convertFloat32ToInt16(inputBuffer);

      // Send audio data to AssemblyAI
      if (resourcesRef.current.assemblyClient) {
        try {
          resourcesRef.current.assemblyClient.send(int16Data.buffer as ArrayBuffer);
        } catch (error) {
          handleError(
            error instanceof Error ? error : new Error('Audio streaming failed'),
            'Voice transcription connection lost'
          );
        }
      }
    };

    source.connect(processorNode);
    processorNode.connect(audioContext.destination);

    resourcesRef.current.audioContext = audioContext;
    resourcesRef.current.processorNode = processorNode;
  }, [convertFloat32ToInt16, handleError]);

  const startRecording = useCallback(async () => {
    if (!state.isSupported) {
      toast.error('Voice input not supported in this browser');
      return;
    }

    if (state.isRecording || state.isConnecting) {
      return;
    }

    const apiKey = process.env.NEXT_PUBLIC_ASSEMBLYAI_API_KEY;
    if (!apiKey) {
      handleError(new Error('API key not configured'), 'Voice transcription not available');
      return;
    }

    setState(prev => ({ ...prev, isConnecting: true, transcriptionError: null }));

    try {
      // Request microphone permission
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: CONNECTION_PARAMS.sampleRate,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true
        }
      });

      resourcesRef.current.mediaStream = mediaStream;

      // Setup AssemblyAI client
      const assemblyClient = new AssemblyAIClient();

      assemblyClient.onTranscription((text: string) => {
        console.log('[useSpeechToText] Transcription callback received:', text);
        if (text.trim()) {
          console.log('[useSpeechToText] Calling onTranscription with:', text.trim());
          onTranscription(text.trim());
        }
      });

      assemblyClient.onError((error: Error) => {
        handleError(error, 'Voice transcription error occurred');
      });

      // Connect to AssemblyAI
      await assemblyClient.connect(apiKey, CONNECTION_PARAMS);
      resourcesRef.current.assemblyClient = assemblyClient;

      // Setup audio processing
      await setupAudioProcessing(mediaStream);

      setState(prev => ({
        ...prev,
        isRecording: true,
        isConnecting: false,
        transcriptionError: null
      }));

    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
          handleError(error, 'Microphone access required for voice input');
        } else if (error.name === 'NotFoundError') {
          handleError(error, 'No microphone found on this device');
        } else {
          handleError(error, 'Voice transcription unavailable, please try again');
        }
      } else {
        handleError(new Error('Unknown error'), 'Voice transcription unavailable, please try again');
      }
    }
  }, [state.isSupported, state.isRecording, state.isConnecting, handleError, onTranscription, setupAudioProcessing]);

  const stopRecording = useCallback(async () => {
    // Set finalizing state to show user we're capturing final text
    setState(prev => ({
      ...prev,
      isRecording: false,
      isConnecting: false,
      isFinalizing: true
    }));

    const resources = resourcesRef.current;

    try {
      // Step 1: Stop audio processing first (stops sending new audio chunks)
      if (resources.processorNode) {
        resources.processorNode.disconnect();
        resources.processorNode = null;
      }

      if (resources.mediaStream) {
        resources.mediaStream.getTracks().forEach(track => track.stop());
        resources.mediaStream = null;
      }

      // Step 2: Small delay to let final audio chunks reach AssemblyAI
      await new Promise(resolve => setTimeout(resolve, 200));

      // Step 3: Close audio context
      if (resources.audioContext && resources.audioContext.state !== 'closed') {
        await resources.audioContext.close();
        resources.audioContext = null;
      }

      // Step 4: Now disconnect AssemblyAI (includes 1000ms delay for final transcripts)
      if (resources.assemblyClient) {
        await resources.assemblyClient.disconnect();
        resources.assemblyClient = null;
      }
    } catch (error) {
      console.error('Error during stop recording:', error);
    }

    // Clear finalizing state
    setState(prev => ({
      ...prev,
      isFinalizing: false
    }));
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupResources();
    };
  }, [cleanupResources]);

  return {
    state,
    startRecording,
    stopRecording
  };
}