'use client';

import { useEffect, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { createClient } from '@supabase/supabase-js';

// Initialize Supabase Client using env variables
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

// Hardcoded workspace ID for testing during the hackathon
const WORKSPACE_ID = 'hackathon-shared-session';

export default function WorkspacePage() {
  const [status, setStatus] = useState('Connecting to Agnes AI...');
  const [aiInsights, setAiInsights] = useState({
    vibe: 'Analyzing context...',
    budget: 'Calculating...',
    spots: []
  });

  const editor = useEditor({
    extensions: [StarterKit],
    content: '<p>Start dumping your TikTok links, restaurant ideas, or vibes here! 🚀</p>',
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      // Send the text update to Supabase Realtime channel
      supabase.channel(`workspace:${WORKSPACE_ID}`).send({
        type: 'broadcast',
        event: 'text-update',
        payload: { content: html },
      });
    },
  });

  useEffect(() => {
    // Listen to real-time keystrokes from other friends
    const channel = supabase.channel(`workspace:${WORKSPACE_ID}`)
      .on('broadcast', { event: 'text-update' }, (payload) => {
        if (editor && payload.payload?.content !== editor.getHTML()) {
          // Update the text editor smoothly without breaking user focus
          editor.commands.setContent(payload.payload.content, false);
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setStatus('Workspace Live 🟢');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [editor]);

  return (
    <div className="flex h-screen w-screen bg-zinc-950 text-zinc-100 font-sans">
      {/* LEFT PANEL: The Collaborative Text Editor */}
      <div className="w-2/3 p-8 flex flex-col border-r border-zinc-800">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white">📝 Shared Outing Canvas</h1>
          <span className="text-xs bg-zinc-800 text-zinc-400 px-3 py-1 rounded-full">{status}</span>
        </div>
        <div className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl p-6 overflow-y-auto focus-within:border-indigo-500 transition-colors">
          <EditorContent editor={editor} className="prose prose-invert max-w-none focus:outline-none" />
        </div>
      </div>

      {/* RIGHT PANEL: The Agnes Passive AI Brain */}
      <div className="w-1/3 p-8 flex flex-col justify-between bg-zinc-900/50">
        <div>
          <div className="mb-6">
            <h2 className="text-xl font-bold text-indigo-400">🧠 Agnes Memory Engine</h2>
            <p className="text-xs text-zinc-400 mt-1">Agnes passively extracts logic & compromises as you type.</p>
          </div>

          <div className="space-y-4">
            <div className="bg-zinc-900 p-4 rounded-lg border border-zinc-800">
              <span className="text-xs text-zinc-500 uppercase tracking-wider block mb-1">Detected Vibe</span>
              <p className="text-sm font-medium text-zinc-200">{aiInsights.vibe}</p>
            </div>

            <div className="bg-zinc-900 p-4 rounded-lg border border-zinc-800">
              <span className="text-xs text-zinc-500 uppercase tracking-wider block mb-1">Group Budget Boundary</span>
              <p className="text-sm font-medium text-zinc-200">{aiInsights.budget}</p>
            </div>

            <div className="bg-zinc-900 p-4 rounded-lg border border-zinc-800">
              <span className="text-xs text-zinc-500 uppercase tracking-wider block mb-1">Extracted Landmarks</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {aiInsights.spots.length === 0 ? (
                  <span className="text-xs text-zinc-500 italic">Waiting for spots to be typed...</span>
                ) : (
                  aiInsights.spots.map((spot, i) => (
                    <span key={i} className="text-xs bg-indigo-950/50 border border-indigo-800 text-indigo-300 px-2py-1 rounded">
                      {spot}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Action button for Phase 5 */}
        <button className="w-full bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold py-3 px-4 rounded-xl transition-all shadow-lg shadow-indigo-600/10">
          ⚡ One-Click Itinerary
        </button>
      </div>
    </div>
  );
}