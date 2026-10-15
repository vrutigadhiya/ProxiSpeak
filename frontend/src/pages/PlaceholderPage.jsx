import { MessageCircle, CircleHelp } from "lucide-react";
export default function PlaceholderPage({ page, onBack }) {
  const Help = page === "Help";
  const Icon = Help ? CircleHelp : MessageCircle;
  return <div className="page-content placeholder-page"><div className="placeholder-icon"><Icon size={28}/></div><div className="eyebrow">COMING SOON</div><h1>{Help ? "How can we help?" : "Messages are on their way."}</h1><p>{Help ? "Guides and tips for your virtual workspace will live here." : "Chat with your teammates without leaving the office. Messaging is planned for a future phase."}</p><button className="primary-button" onClick={onBack}>Back to office</button></div>;
}
