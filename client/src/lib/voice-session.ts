// Global singleton to manage voice session and prevent duplicate connections

type SessionState = "idle" | "connecting" | "connected" | "disconnecting";

interface VoiceSession {
  state: SessionState;
  endSessionFn: (() => Promise<void>) | null;
}

const globalSession: VoiceSession = {
  state: "idle",
  endSessionFn: null,
};

export function getSessionState(): SessionState {
  return globalSession.state;
}

export function setSessionState(state: SessionState): void {
  console.log(`Voice session state: ${globalSession.state} -> ${state}`);
  globalSession.state = state;
}

export function setEndSessionFn(fn: (() => Promise<void>) | null): void {
  globalSession.endSessionFn = fn;
}

export async function endCurrentSession(): Promise<void> {
  if (globalSession.state === "connected" && globalSession.endSessionFn) {
    console.log("Ending current voice session...");
    setSessionState("disconnecting");
    try {
      await globalSession.endSessionFn();
      // Wait for WebRTC to fully close
      await new Promise(resolve => setTimeout(resolve, 300));
    } catch (err) {
      console.error("Error ending session:", err);
    }
    globalSession.endSessionFn = null;
    setSessionState("idle");
    console.log("Voice session ended");
  }
}

export function canStartNewSession(): boolean {
  return globalSession.state === "idle";
}
