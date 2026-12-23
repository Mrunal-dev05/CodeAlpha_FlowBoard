"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { API_BASE_URL, API_PROXY_ENABLED } from "@/lib/api-client";

export interface OnlineCollaborator {
  id: string;
  name: string;
  avatarUrl: string | null;
}

export interface IncomingNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  resourceUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface UseWorkspaceSocketOptions {
  workspaceId: string | null;
  onCommentCreated?: (payload: { taskId: string; comment: unknown }) => void;
  onNotification?: (notification: IncomingNotification) => void;
}

export function useWorkspaceSocket({
  workspaceId,
  onCommentCreated,
  onNotification,
}: UseWorkspaceSocketOptions) {
  const [connected, setConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<OnlineCollaborator[]>([]);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const socketOrigin = API_BASE_URL || (API_PROXY_ENABLED ? window.location.origin : "");
    if (!workspaceId || !socketOrigin) {
      setConnected(false);
      setOnlineUsers([]);
      return;
    }

    const socket = io(socketOrigin, {
      path: "/socket.io",
      withCredentials: true,
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit(
        "workspace:join",
        workspaceId,
        (ack?: { ok: boolean; online?: OnlineCollaborator[] }) => {
          if (ack?.ok && ack.online) {
            setOnlineUsers(ack.online);
          }
        }
      );
    });

    socket.on("disconnect", () => {
      setConnected(false);
      setOnlineUsers([]);
    });
    socket.on("connect_error", () => {
      setConnected(false);
      setOnlineUsers([]);
    });

    socket.on(
      "presence:update",
      (payload: { workspaceId: string; online: OnlineCollaborator[] }) => {
        if (payload.workspaceId === workspaceId) {
          setOnlineUsers(payload.online);
        }
      }
    );

    if (onCommentCreated) {
      socket.on("comment:created", onCommentCreated);
    }

    if (onNotification) {
      socket.on("notification:new", onNotification);
    }

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [workspaceId, onCommentCreated, onNotification]);

  function emitTyping(taskId: string, isTyping: boolean) {
    if (!workspaceId || !socketRef.current) return;
    socketRef.current.emit("comment:typing", { workspaceId, taskId, isTyping });
  }

  return { connected, onlineUsers, emitTyping };
}
