import React from 'react';
import { MessageSquare } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import MessagingWorkspace from '../../components/communication/MessagingWorkspace';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function StudentMessagesPage() {
  const [searchParams] = useSearchParams();
  const initialConv = searchParams.get('conversation');

  useDocumentTitle('Messages');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold flex items-center gap-2 text-[#1E293B] dark:text-white">
          <MessageSquare className="w-6 h-6 text-[#DC2626]" />
          Messages &amp; Conversations
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Direct and group messaging with instructors and university administration, with verified delivery status and attachments.
        </p>
      </div>

      <MessagingWorkspace initialConversationId={initialConv} />
    </div>
  );
}
