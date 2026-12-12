export default function AiNotice({ used, cap }) {
  return (
    <p className="ai-notice">
      Your descriptions and role titles are processed by Google's Gemini to draft bullets. Your name and contact info are never sent.
      <span className="ai-usage">{used} of {cap} AI drafts used today</span>
    </p>
  );
}
