
import { useCallback, useEffect, useRef, useState } from "react";
import socket from "../services/socket";

const TURN_URL = import.meta.env.VITE_TURN_URL;

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  ...(TURN_URL
    ? [
        {
          urls: TURN_URL,
          username: import.meta.env.VITE_TURN_USERNAME,
          credential: import.meta.env.VITE_TURN_CREDENTIAL,
        },
      ]
    : []),
];

// Run WebRTC operations one at a time for each peer.
function enqueuePeerTask(record, task) {
  const next = record.signalQueue.then(task, task);

  record.signalQueue = next.catch((error) => {
    console.warn("WebRTC signaling operation failed:", error);
  });

  return next;
}

export default function useProximityAudio({
  remoteUsers = [],
  position,
  range = 12,
  canvasRef,
}) {
  const [micOn, setMicOn] = useState(false);
  const [audioStatus, setAudioStatus] = useState(
    "Enable audio to hear teammates"
  );
  const [micError, setMicError] = useState("");
  const [nearbyCount, setNearbyCount] = useState(0);

  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map());
  const audioElementsRef = useRef(new Map());

  const micOnRef = useRef(micOn);
  const usersRef = useRef(remoteUsers);
  const positionRef = useRef(position);
  const rangeRef = useRef(range);
  const mountedRef = useRef(true);

  micOnRef.current = micOn;
  usersRef.current = remoteUsers;
  positionRef.current = position;
  rangeRef.current = range;

  // Remove remote audio.
  const removeRemoteAudio = useCallback((peerId) => {
    const audio = audioElementsRef.current.get(peerId);

    if (audio) {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
      audioElementsRef.current.delete(peerId);
    }
  }, []);

  // Close a peer connection.
  const closePeer = useCallback(
    (peerId) => {
      const record = peersRef.current.get(peerId);

      if (record) {
        record.pc.onicecandidate = null;
        record.pc.ontrack = null;
        record.pc.onconnectionstatechange = null;
        record.pc.oniceconnectionstatechange = null;

        record.pc.close();
        peersRef.current.delete(peerId);
      }

      removeRemoteAudio(peerId);
    },
    [removeRemoteAudio]
  );

  // Create one peer connection per teammate.
  const createPeer = useCallback((peerId) => {
    const existing = peersRef.current.get(peerId);

    if (existing) return existing;

    const pc = new RTCPeerConnection({
      iceServers: ICE_SERVERS,
    });

    const transceiver = pc.addTransceiver("audio", {
      direction: "sendrecv",
    });

    const record = {
      pc,
      sender: transceiver.sender,
      pendingIce: [],

      // Negotiation flags.
      offered: false,
      makingOffer: false,
      ignoreOffer: false,
      isPolite: String(socket.id) < String(peerId),

      // Serialize all signaling operations.
      signalQueue: Promise.resolve(),

      // Prevent duplicate offers.
      processingOffer: false,
      processingAnswer: false,
      lastRemoteOfferSdp: null,
    };

    peersRef.current.set(peerId, record);

    // Attach microphone if already enabled.
    const localTrack =
      localStreamRef.current?.getAudioTracks?.()[0];

    if (localTrack) {
      transceiver.sender.replaceTrack(localTrack).catch((error) => {
        console.warn("Could not attach microphone:", error);
      });
    }

    // Send ICE candidates.
    pc.onicecandidate = (event) => {
      if (event.candidate && socket.connected) {
        socket.emit("voice:ice", {
          to: peerId,
          candidate: event.candidate,
        });
      }
    };

    // Receive remote audio.
    pc.ontrack = (event) => {
      const remoteStream =
        event.streams?.[0] || new MediaStream([event.track]);

      let audio = audioElementsRef.current.get(peerId);

      if (!audio) {
        audio = document.createElement("audio");

        audio.autoplay = true;
        audio.playsInline = true;
        audio.controls = false;
        audio.volume = 1;

        audio.setAttribute("aria-hidden", "true");
        audio.dataset.proxispeakPeer = peerId;

        audio.style.position = "fixed";
        audio.style.width = "1px";
        audio.style.height = "1px";
        audio.style.opacity = "0";
        audio.style.pointerEvents = "none";

        document.body.appendChild(audio);
        audioElementsRef.current.set(peerId, audio);
      }

      audio.srcObject = remoteStream;

      audio.play()
        .then(() => {
          if (mountedRef.current) {
            setAudioStatus("Voice connected");
          }
        })
        .catch((error) => {
          console.warn("Automatic audio playback blocked:", error);

          if (mountedRef.current) {
            setAudioStatus("Tap Enable audio to hear teammates");
          }
        });
    };

    pc.onconnectionstatechange = () => {
      if (!mountedRef.current) return;

      if (pc.connectionState === "connected") {
        setAudioStatus("Voice connected");
      } else if (pc.connectionState === "failed") {
        setAudioStatus(
          "Voice failed — configure a TURN server for this network"
        );
      } else if (pc.connectionState === "disconnected") {
        setAudioStatus("Reconnecting voice…");
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (!mountedRef.current) return;

      if (pc.iceConnectionState === "failed") {
        setAudioStatus(
          "Network blocked direct voice — TURN server required"
        );
      }
    };

    return record;
  }, []);

  // Add ICE candidates received before the remote description.
  const flushPendingIce = useCallback(async (record) => {
    const pc = record.pc;

    if (!pc.remoteDescription) return;

    const queued = record.pendingIce.splice(0);

    for (const candidate of queued) {
      if (pc.signalingState === "closed") return;

      try {
        await pc.addIceCandidate(candidate);
      } catch (error) {
        console.warn("Could not add queued ICE candidate:", error);
      }
    }
  }, []);

  // Find nearby teammates and establish connections.
  const syncNearbyPeers = useCallback(async () => {
    if (!socket.connected || !positionRef.current) return;

    const rect = canvasRef?.current?.getBoundingClientRect?.();

    const width = rect?.width || 1000;
    const height = rect?.height || 500;

    const radiusPx =
      Math.min(width, height) * (Number(rangeRef.current) / 100);

    const currentPosition = positionRef.current;

    const nearby = usersRef.current.filter((person) => {
      if (!person?.id || person.id === socket.id) return false;

      const dx =
        ((Number(person.x) - Number(currentPosition.x)) / 100) *
        width;

      const dy =
        ((Number(person.y) - Number(currentPosition.y)) / 100) *
        height;

      return Math.hypot(dx, dy) <= radiusPx;
    });

    if (mountedRef.current) {
      setNearbyCount(nearby.length);
    }

    const desiredPeers = new Set();

    for (const person of nearby) {
      if (!micOnRef.current && !person.micOn) continue;

      desiredPeers.add(person.id);

      const record = createPeer(person.id);

      // Only the user with the greater socket ID starts the offer.
      if (String(socket.id) > String(person.id)) {
        await enqueuePeerTask(record, async () => {
          const pc = record.pc;

          if (
            pc.signalingState === "closed" ||
            record.offered ||
            record.makingOffer ||
            pc.signalingState !== "stable"
          ) {
            return;
          }

          record.makingOffer = true;

          try {
            const offer = await pc.createOffer();

            if (pc.signalingState !== "stable") return;

            await pc.setLocalDescription(offer);

            if (pc.signalingState === "have-local-offer") {
              record.offered = true;

              if (socket.connected) {
                socket.emit("voice:offer", {
                  to: person.id,
                  offer: pc.localDescription,
                });
              }
            }
          } catch (error) {
            record.offered = false;

            console.error(
              "Could not start voice connection:",
              error
            );
          } finally {
            record.makingOffer = false;
          }
        });
      }
    }

    // Close connections to users who are no longer nearby.
    for (const peerId of peersRef.current.keys()) {
      if (!desiredPeers.has(peerId)) {
        closePeer(peerId);
      }
    }

    // Update microphone tracks.
    const localTrack = micOnRef.current
      ? localStreamRef.current?.getAudioTracks?.()[0] || null
      : null;

    for (const record of peersRef.current.values()) {
      if (record.pc.signalingState === "closed") continue;

      record.sender.replaceTrack(localTrack).catch((error) => {
        console.warn("Could not update microphone track:", error);
      });
    }
  }, [canvasRef, closePeer, createPeer]);

  // Register WebRTC signaling events.
  useEffect(() => {
    mountedRef.current = true;

    // Handle incoming offers.
    const onOffer = ({ from, offer } = {}) => {
      if (!from || !offer) return;

      const record = createPeer(from);

      enqueuePeerTask(record, async () => {
        const pc = record.pc;

        if (pc.signalingState === "closed") return;

        // Ignore an already processed duplicate offer.
        if (
          record.lastRemoteOfferSdp &&
          record.lastRemoteOfferSdp === offer.sdp &&
          pc.signalingState === "stable"
        ) {
          console.warn("Ignoring duplicate voice offer:", from);
          return;
        }

        const offerCollision =
          record.makingOffer ||
          pc.signalingState !== "stable";

        // The impolite peer ignores simultaneous offers.
        record.ignoreOffer =
          !record.isPolite && offerCollision;

        if (record.ignoreOffer) {
          console.warn("Ignoring conflicting voice offer:", from);
          return;
        }

        record.processingOffer = true;

        try {
          // Roll back our own offer if we are the polite peer.
          if (
            offerCollision &&
            record.isPolite &&
            pc.signalingState === "have-local-offer"
          ) {
            await pc.setLocalDescription({
              type: "rollback",
            });
          }

          // Only process an offer in a valid state.
          if (pc.signalingState !== "stable") {
            console.warn(
              "Cannot process offer in state:",
              pc.signalingState
            );
            return;
          }

          await pc.setRemoteDescription(offer);

          record.lastRemoteOfferSdp = offer.sdp;
          record.ignoreOffer = false;

          // createAnswer is valid only in this state.
          if (pc.signalingState !== "have-remote-offer") {
            console.warn(
              "Answer skipped. Current state:",
              pc.signalingState
            );
            return;
          }

          await flushPendingIce(record);

          const answer = await pc.createAnswer();

          // Check again before setting the local answer.
          if (pc.signalingState !== "have-remote-offer") {
            console.warn(
              "Local answer skipped. Current state:",
              pc.signalingState
            );
            return;
          }

          await pc.setLocalDescription(answer);

          if (
            pc.signalingState === "stable" &&
            socket.connected
          ) {
            socket.emit("voice:answer", {
              to: from,
              answer: pc.localDescription,
            });
          }
        } catch (error) {
          console.error("Could not answer voice call:", error);
        } finally {
          record.processingOffer = false;
        }
      });
    };

    // Handle incoming answers.
    const onAnswer = ({ from, answer } = {}) => {
      if (!from || !answer) return;

      const record = peersRef.current.get(from);

      if (!record) return;

      enqueuePeerTask(record, async () => {
        const pc = record.pc;

        if (
          pc.signalingState === "closed" ||
          pc.signalingState !== "have-local-offer" ||
          record.processingAnswer
        ) {
          console.warn(
            "Ignoring outdated answer:",
            from,
            pc.signalingState
          );
          return;
        }

        record.processingAnswer = true;

        try {
          await pc.setRemoteDescription(answer);
          await flushPendingIce(record);
        } catch (error) {
          console.error(
            "Could not accept voice answer:",
            error
          );
        } finally {
          record.processingAnswer = false;
        }
      });
    };

    // Handle incoming ICE candidates.
    const onIce = ({ from, candidate } = {}) => {
      if (!from || !candidate) return;

      const record = createPeer(from);

      enqueuePeerTask(record, async () => {
        const pc = record.pc;

        if (pc.signalingState === "closed") return;

        if (record.ignoreOffer) return;

        if (!pc.remoteDescription) {
          record.pendingIce.push(candidate);
          return;
        }

        try {
          await pc.addIceCandidate(candidate);
        } catch (error) {
          console.warn("Could not add ICE candidate:", error);
        }
      });
    };

    const onPeerLeft = ({ id } = {}) => {
      if (id) closePeer(id);
    };

    const onDisconnect = () => {
      for (const peerId of peersRef.current.keys()) {
        closePeer(peerId);
      }

      if (mountedRef.current) {
        setAudioStatus("Voice disconnected");
      }
    };

    socket.on("voice:offer", onOffer);
    socket.on("voice:answer", onAnswer);
    socket.on("voice:ice", onIce);

    socket.on("user-left", onPeerLeft);
    socket.on("disconnect", onDisconnect);
    socket.on("connect", syncNearbyPeers);

    return () => {
      mountedRef.current = false;

      socket.off("voice:offer", onOffer);
      socket.off("voice:answer", onAnswer);
      socket.off("voice:ice", onIce);

      socket.off("user-left", onPeerLeft);
      socket.off("disconnect", onDisconnect);
      socket.off("connect", syncNearbyPeers);

      for (const peerId of peersRef.current.keys()) {
        closePeer(peerId);
      }

      localStreamRef.current?.getTracks?.().forEach((track) => {
        track.stop();
      });

      localStreamRef.current = null;
    };
  }, [
    closePeer,
    createPeer,
    flushPendingIce,
    syncNearbyPeers,
  ]);

  // Recheck proximity when users, position, range, or mic changes.
  useEffect(() => {
    syncNearbyPeers();
  }, [remoteUsers, position, range, micOn, syncNearbyPeers]);

  // Recalculate when the canvas changes size.
  useEffect(() => {
    const element = canvasRef?.current;

    if (!element || typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const observer = new ResizeObserver(() => {
      syncNearbyPeers();
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [canvasRef, syncNearbyPeers]);

  // Enable or mute microphone.
  const toggleMic = useCallback(async () => {
    setMicError("");

    if (micOnRef.current) {
      micOnRef.current = false;

      localStreamRef.current?.getAudioTracks?.().forEach((track) => {
        track.enabled = false;
      });

      setMicOn(false);

      if (socket.connected) {
        socket.emit("mic-status", false);
      }

      setAudioStatus("Microphone muted");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError(
        "Microphone access requires HTTPS and a supported browser."
      );

      setAudioStatus("Microphone unavailable");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      localStreamRef.current = stream;

      stream.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });

      micOnRef.current = true;
      setMicOn(true);

      if (socket.connected) {
        socket.emit("mic-status", true);
      }

      setAudioStatus("Microphone enabled");

      await syncNearbyPeers();
    } catch (error) {
      console.error("Microphone permission/device error:", error);

      setMicError(
        error.name === "NotAllowedError"
          ? "Microphone permission was blocked. Allow microphone access in browser settings."
          : error.name === "NotFoundError"
            ? "No microphone was found. Connect or select a microphone."
            : "Could not access the microphone. Check browser and device settings."
      );

      setAudioStatus("Microphone unavailable");
    }
  }, [syncNearbyPeers]);

  // Unlock remote audio after a user click.
  const unlockAudio = useCallback(async () => {
    let played = 0;

    for (const audio of audioElementsRef.current.values()) {
      try {
        await audio.play();
        played += 1;
      } catch (error) {
        console.warn("Audio playback is still blocked:", error);
      }
    }

    setAudioStatus(
      played
        ? "Audio playback enabled"
        : "Audio ready — move near a speaking teammate"
    );
  }, []);

  // Mute microphone without stopping the stream.
  const stopMic = useCallback(() => {
    micOnRef.current = false;
    setMicOn(false);

    localStreamRef.current?.getAudioTracks?.().forEach((track) => {
      track.enabled = false;
    });

    if (socket.connected) {
      socket.emit("mic-status", false);
    }
  }, []);

  return {
    micOn,
    toggleMic,
    stopMic,
    audioStatus,
    micError,
    nearbyCount,
    unlockAudio,
  };
}
