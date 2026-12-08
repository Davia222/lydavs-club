// Voice chat on top of LiveKit. No React in here, so it is easy to test and to reuse.
import { Room, RoomEvent, Track } from "livekit-client";

export class VoiceChat {
  private room: Room | null = null;
  micOn = false;

  constructor(
    private container: HTMLElement,
    private onChange: () => void
  ) {}

  get connected() {
    return this.room?.state === "connected";
  }

  /** Must be called from a click: browsers only allow audio and the mic after a user gesture. */
  async connect(url: string, token: string, withMic: boolean): Promise<{ micDenied: boolean }> {
    const room = new Room({
      dynacast: true,
      audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });

    room.on(RoomEvent.TrackSubscribed, (track, _pub, participant) => {
      if (track.kind !== Track.Kind.Audio) return;
      const el = track.attach();
      el.dataset.identity = participant.identity;
      this.container.appendChild(el);
    });
    room.on(RoomEvent.TrackUnsubscribed, (track) => {
      track.detach().forEach((el) => el.remove());
    });
    room.on(RoomEvent.ParticipantDisconnected, (participant) => {
      // belt and braces: remove anything still attached for someone who left
      this.container
        .querySelectorAll(`[data-identity="${CSS.escape(participant.identity)}"]`)
        .forEach((el) => el.remove());
    });
    room.on(RoomEvent.Disconnected, () => {
      this.micOn = false;
      this.room = null;
      this.onChange();
    });

    await room.connect(url, token);
    this.room = room;
    await room.startAudio();

    let micDenied = false;
    if (withMic) {
      try {
        await this.setMic(true);
      } catch {
        micDenied = true; // listen-only is still fine
      }
    }
    this.onChange();
    return { micDenied };
  }

  async setMic(on: boolean) {
    if (!this.room) return;
    await this.room.localParticipant.setMicrophoneEnabled(on);
    this.micOn = on;
    this.onChange();
  }

  /** identity -> 0..1. People who aren't in the map are silent. */
  setVolumes(volumes: Map<string, number>) {
    if (!this.room) return;
    for (const [identity, participant] of this.room.remoteParticipants) {
      participant.setVolume(volumes.get(identity) ?? 0);
    }
  }

  get speaking(): Set<string> {
    const s = new Set<string>();
    this.room?.remoteParticipants.forEach((p) => p.isSpeaking && s.add(p.identity));
    if (this.room?.localParticipant.isSpeaking) s.add(this.room.localParticipant.identity);
    return s;
  }

  async disconnect() {
    await this.room?.disconnect();
    this.room = null;
    this.micOn = false;
    this.container.replaceChildren();
    this.onChange();
  }
}

/** Full volume close up, fading to silence with distance. Metres. */
export function proximityVolume(distance: number, near = 3, far = 14): number {
  if (distance <= near) return 1;
  if (distance >= far) return 0;
  return 1 - (distance - near) / (far - near);
}
