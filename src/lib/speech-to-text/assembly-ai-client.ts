/**
 * AssemblyAI client for real-time speech transcription using raw WebSocket API
 *
 * Provides a wrapper around AssemblyAI's WebSocket API with proper
 * connection management, error handling, and state tracking.
 */

export interface ConnectionParams {
  sampleRate: number;
  formatTurns: boolean;
  endOfTurnConfidenceThreshold: number;
  minEndOfTurnSilenceWhenConfident: number;
  maxTurnSilence: number;
  language: string;
}

export type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'error';

/**
 * Client for AssemblyAI real-time transcription using WebSocket API
 *
 * Handles connection lifecycle, audio streaming, and transcription events
 * with comprehensive error handling and state management.
 */
export class AssemblyAIClient {
  private ws: WebSocket | null = null;
  private connectionState: ConnectionState = 'disconnected';
  private transcriptionCallback: ((text: string) => void) | null = null;
  private errorCallback: ((error: Error) => void) | null = null;
  private finalizeTimeout: number | null = null;
  private turnTranscripts: Map<number, string> = new Map();

  /**
   * Establishes connection to AssemblyAI with authentication
   *
   * @param apiKey - AssemblyAI API key
   * @param params - Connection parameters for audio configuration
   * @returns Promise that resolves when connection is established
   * @throws Error if connection fails or parameters are invalid
   */
  async connect(apiKey: string, params: ConnectionParams): Promise<void> {
    if (this.connectionState === 'connected') {
      throw new Error('Client is already connected');
    }

    if (this.connectionState === 'connecting') {
      throw new Error('Connection already in progress');
    }

    if (!apiKey?.trim()) {
      throw new Error('API key is required');
    }

    this.validateConnectionParams(params);
    this.connectionState = 'connecting';

    return new Promise((resolve, reject) => {
      try {
        // Build WebSocket URL with query parameters
        const queryParams = new URLSearchParams({
          sample_rate: params.sampleRate.toString(),
          format_turns: params.formatTurns.toString(),
          end_of_turn_confidence_threshold: params.endOfTurnConfidenceThreshold.toString(),
          min_end_of_turn_silence_when_confident: params.minEndOfTurnSilenceWhenConfident.toString(),
          max_turn_silence: params.maxTurnSilence.toString(),
          language: params.language
        });

        // Add token to query params for browser authentication
        queryParams.append('token', apiKey);

        const wsUrl = `wss://streaming.assemblyai.com/v3/ws?${queryParams.toString()}`;

        // Create WebSocket connection
        this.ws = new WebSocket(wsUrl);

        // Store resolve/reject for use in event handlers
        let resolved = false;

        this.ws.onopen = () => {
          if (!resolved) {
            this.connectionState = 'connected';
            resolved = true;
            resolve();
          }
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        this.ws.onerror = (event) => {
          this.connectionState = 'error';
          const error = new Error('WebSocket error occurred');

          if (!resolved) {
            resolved = true;
            reject(error);
          } else {
            this.handleError(error);
          }
        };

        this.ws.onclose = (event) => {
          const wasConnected = this.connectionState === 'connected';
          this.connectionState = 'disconnected';

          if (!resolved) {
            resolved = true;
            reject(new Error(`WebSocket closed during connection: ${event.code} ${event.reason}`));
          } else if (wasConnected && event.code !== 1000) {
            this.handleError(new Error(`Connection closed unexpectedly: ${event.code} ${event.reason}`));
          }
        };

      } catch (error) {
        this.connectionState = 'error';
        const connectionError = error instanceof Error
          ? new Error(`Failed to connect to AssemblyAI: ${error.message}`)
          : new Error('Failed to connect to AssemblyAI');

        reject(connectionError);
      }
    });
  }

  /**
   * Sends binary audio data to AssemblyAI for transcription
   *
   * @param audioData - Raw audio data as ArrayBuffer
   * @throws Error if not connected or audio data is invalid
   */
  send(audioData: ArrayBuffer): void {
    if (this.connectionState !== 'connected') {
      throw new Error('Client is not connected. Call connect() first.');
    }

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket is not available');
    }

    if (!audioData || audioData.byteLength === 0) {
      throw new Error('Audio data cannot be empty');
    }

    try {
      this.ws.send(audioData);
    } catch (error) {
      const sendError = error instanceof Error
        ? new Error(`Failed to send audio data: ${error.message}`)
        : new Error('Failed to send audio data');

      this.handleError(sendError);
      throw sendError;
    }
  }

  /**
   * Registers callback for transcription events
   *
   * @param callback - Function to call when transcription text is received
   */
  onTranscription(callback: (text: string) => void): void {
    this.transcriptionCallback = callback;
  }

  /**
   * Registers callback for error events
   *
   * @param callback - Function to call when errors occur
   */
  onError(callback: (error: Error) => void): void {
    this.errorCallback = callback;
  }

  /**
   * Closes connection and cleans up resources
   *
   * Waits for final transcripts before closing to avoid losing partial text.
   * Safe to call multiple times. Does not throw errors.
   */
  async disconnect(): Promise<void> {
    // Clear any existing timeout
    if (this.finalizeTimeout !== null) {
      window.clearTimeout(this.finalizeTimeout);
      this.finalizeTimeout = null;
    }

    return new Promise((resolve) => {
      try {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          // Send termination message
          const terminateMessage = JSON.stringify({ type: 'Terminate' });
          this.ws.send(terminateMessage);

          // Wait 1000ms for final Turn events before closing (matches official example)
          this.finalizeTimeout = window.setTimeout(() => {
            try {
              // Close the WebSocket
              if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                this.ws.close(1000, 'Client disconnect');
              }

              this.cleanup();
              resolve();
            } catch (error) {
              console.error('Error during finalization:', error);
              this.cleanup();
              resolve();
            }
          }, 1000);
        } else {
          this.cleanup();
          resolve();
        }
      } catch (error) {
        console.error('Error during disconnect:', error);
        this.cleanup();
        resolve();
      }
    });
  }

  /**
   * Internal cleanup helper
   */
  private cleanup(): void {
    if (this.finalizeTimeout !== null) {
      window.clearTimeout(this.finalizeTimeout);
      this.finalizeTimeout = null;
    }

    this.ws = null;
    this.connectionState = 'disconnected';
    this.transcriptionCallback = null;
    this.errorCallback = null;
    this.turnTranscripts.clear();
  }

  /**
   * Returns current connection state
   *
   * @returns Current connection state
   */
  getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  /**
   * Validates connection parameters
   *
   * @param params - Connection parameters to validate
   * @throws Error if parameters are invalid
   */
  private validateConnectionParams(params: ConnectionParams): void {
    if (!params) {
      throw new Error('Connection parameters are required');
    }

    if (!Number.isInteger(params.sampleRate) || params.sampleRate <= 0) {
      throw new Error('Sample rate must be a positive integer');
    }

    if (typeof params.endOfTurnConfidenceThreshold !== 'number' ||
        params.endOfTurnConfidenceThreshold < 0 ||
        params.endOfTurnConfidenceThreshold > 1) {
      throw new Error('endOfTurnConfidenceThreshold must be a number between 0 and 1');
    }

    if (!Number.isInteger(params.minEndOfTurnSilenceWhenConfident) ||
        params.minEndOfTurnSilenceWhenConfident < 0) {
      throw new Error('minEndOfTurnSilenceWhenConfident must be a non-negative integer');
    }

    if (!Number.isInteger(params.maxTurnSilence) || params.maxTurnSilence < 0) {
      throw new Error('maxTurnSilence must be a non-negative integer');
    }

    if (!params.language?.trim()) {
      throw new Error('Language must be a non-empty string');
    }
  }

  /**
   * Handles incoming WebSocket messages
   */
  private handleMessage(data: string): void {
    try {
      const message = JSON.parse(data);
      const msgType = message.type;

      console.log('[AssemblyAI] Message type:', msgType, 'Full message:', message);

      if (msgType === 'Begin') {
        // Session started - no action needed
        console.log('AssemblyAI session began:', message.id);
      } else if (msgType === 'PartialTranscript') {
        // Partial transcription (formatTurns: false mode)
        const transcript = message.text || '';
        console.log('[AssemblyAI] PartialTranscript text:', transcript);

        // Send partial transcript for real-time updates
        if (transcript.trim() && this.transcriptionCallback) {
          this.transcriptionCallback(transcript.trim());
        }
      } else if (msgType === 'FinalTranscript') {
        // Final transcription (formatTurns: false mode)
        const transcript = message.text || '';
        console.log('[AssemblyAI] FinalTranscript text:', transcript);

        // Send final transcript
        if (transcript.trim() && this.transcriptionCallback) {
          this.transcriptionCallback(transcript.trim());
        }
      } else if (msgType === 'Turn') {
        // Turn messages (sent in both formatTurns modes)
        const turnOrder = message.turn_order as number;
        const transcript = message.transcript || '';
        const endOfTurn = message.end_of_turn as boolean;

        console.log('[AssemblyAI] Turn order:', turnOrder, 'End of turn:', endOfTurn, 'Transcript:', transcript);

        // Update the transcript for this turn order
        if (transcript.trim()) {
          this.turnTranscripts.set(turnOrder, transcript.trim());
        }

        // Build cumulative transcript from all turns in order
        const cumulativeTranscript = Array.from(this.turnTranscripts.entries())
          .sort((a, b) => a[0] - b[0]) // Sort by turn order
          .map(([_, text]) => text)
          .join(' ');

        console.log('[AssemblyAI] Cumulative transcript:', cumulativeTranscript);

        // Send cumulative transcript on every update
        if (cumulativeTranscript && this.transcriptionCallback) {
          this.transcriptionCallback(cumulativeTranscript);
        }
      } else if (msgType === 'Termination') {
        // Session terminated
        console.log('AssemblyAI session terminated');
      } else {
        console.log('[AssemblyAI] Unknown message type:', msgType);
      }
    } catch (error) {
      const parseError = error instanceof Error
        ? new Error(`Failed to process message: ${error.message}`)
        : new Error('Failed to process message');

      this.handleError(parseError);
    }
  }

  /**
   * Handles errors and notifies error callback
   *
   * @param error - Error that occurred
   */
  private handleError(error: Error): void {
    if (this.errorCallback) {
      try {
        this.errorCallback(error);
      } catch (callbackError) {
        // Error callback threw - log but don't re-throw to avoid infinite loops
        console.error('Error in error callback:', callbackError);
      }
    }
  }
}
