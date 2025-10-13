"use client";

import { Mic, Square, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface VoiceRecordingButtonProps {
  isRecording: boolean;
  isConnecting: boolean;
  isFinalizing: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  disabled?: boolean;
  className?: string;
}

export function VoiceRecordingButton({
  isRecording,
  isConnecting,
  isFinalizing,
  onStartRecording,
  onStopRecording,
  disabled = false,
  className,
}: VoiceRecordingButtonProps) {
  const handleClick = () => {
    if (isRecording) {
      onStopRecording();
    } else {
      onStartRecording();
    }
  };

  const getAriaLabel = () => {
    if (isConnecting) return "Connecting to voice service";
    if (isFinalizing) return "Finalizing transcription";
    if (isRecording) return "Stop recording";
    return "Start voice recording";
  };

  const getIcon = () => {
    if (isConnecting || isFinalizing) {
      return <Loader2 className="h-4 w-4 animate-spin" />;
    }
    if (isRecording) {
      return <Square className="h-4 w-4" />;
    }
    return <Mic className="h-4 w-4" />;
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleClick}
      disabled={disabled || isConnecting || isFinalizing}
      aria-label={getAriaLabel()}
      aria-pressed={isRecording}
      role="button"
      className={cn(
        "transition-all duration-200",
        isRecording && "bg-red-500 hover:bg-red-600 text-white animate-pulse",
        isFinalizing && "opacity-75",
        className
      )}
    >
      {getIcon()}
    </Button>
  );
}