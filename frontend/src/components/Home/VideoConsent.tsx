import React, { useState } from 'react';
import { Film, MessageSquare } from 'lucide-react';
import { WatchVideoButton } from './WatchVideoButton.tsx';
import { CreateVideoJobRequest } from '../../lib/video.ts';

interface VideoConsentProps {
  /** Lesson topic, used in the question so the choice stays tied to this lesson. */
  topic: string;
  prompt?: string | null;
  videoRequest: CreateVideoJobRequest;
  onMetaUpdate?: (updates: Record<string, any>) => void;
}

/**
 * Asks the learner whether the lesson should become an animated video.
 *
 * No job is created while the question is on screen: only "Yes" mounts the video
 * control that submits POST /video-jobs, and that control is mounted once so a
 * repeated click cannot queue a second job. Declining is stored on the message
 * meta, so it survives a reload and stays attached to this lesson.
 */
export const VideoConsent: React.FC<VideoConsentProps> = ({
  topic,
  prompt,
  videoRequest,
  onMetaUpdate,
}) => {
  const [choice, setChoice] = useState<'pending' | 'accepted' | 'declined'>('pending');

  if (choice === 'accepted') {
    return (
      <WatchVideoButton
        videoRequest={videoRequest}
        autoStart
        onMetaUpdate={(updates) => onMetaUpdate?.(updates)}
      />
    );
  }

  if (choice === 'declined') {
    return (
      <p className="text-[12px] text-[#8A8A90] flex items-center gap-1.5">
        <MessageSquare className="w-3.5 h-3.5" />
        <span>Continuing with text. No video will be generated.</span>
      </p>
    );
  }

  return (
    <div className="w-full my-2 rounded-[16px] bg-[#FAFAFB] border border-[#6C5CFF]/20 p-3.5 shadow-2xs">
      <div className="flex items-start gap-2.5">
        <span className="w-7 h-7 rounded-full bg-[#6C5CFF]/10 text-[#6C5CFF] flex items-center justify-center shrink-0">
          <Film className="w-3.5 h-3.5" />
        </span>
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-[#111113] leading-relaxed">
            {prompt || `Would you like me to generate an animated video explaining ${topic}?`}
          </p>
          <p className="text-[11.5px] text-[#8A8A90] mt-0.5">
            The video teaches this lesson, not just the request.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-3">
        <button
          type="button"
          data-cursor="button"
          onClick={() => setChoice('accepted')}
          className="px-3.5 py-1.5 rounded-[10px] bg-[#111113] hover:bg-[#222226] text-white text-[12px] font-semibold transition-all cursor-pointer"
        >
          Yes, generate video
        </button>
        <button
          type="button"
          data-cursor="button"
          onClick={() => {
            setChoice('declined');
            onMetaUpdate?.({ video_declined: true });
          }}
          className="px-3.5 py-1.5 rounded-[10px] bg-white border border-black/[0.12] hover:bg-black/[0.03] text-[#333339] text-[12px] font-medium transition-all cursor-pointer"
        >
          No, continue with text
        </button>
      </div>
    </div>
  );
};
