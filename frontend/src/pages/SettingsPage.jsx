import { Bell, LockKeyhole, Palette, Volume2, UserRound } from "lucide-react";
const groups = [
  { icon: UserRound, title: "Profile", description: "Manage your name and workspace identity", action: "Edit profile" },
  { icon: Bell, title: "Notifications", description: "Choose when ProxiSpeak can notify you", action: "Configure" },
  { icon: Volume2, title: "Audio preferences", description: "Microphone and speaker settings will be available here", action: "Coming soon" },
  { icon: Palette, title: "Appearance", description: "Customize how your workspace looks", action: "Default theme" },
  { icon: LockKeyhole, title: "Privacy & security", description: "Manage account security and session settings", action: "Coming soon" },
];
export default function SettingsPage() {
  return <div className="page-content secondary-page"><section className="page-intro"><div className="eyebrow"><span className="eyebrow-line" /> PREFERENCES</div><h1>Settings & <span>preferences.</span></h1><p>Make your virtual workspace feel like yours.</p></section><div className="settings-list">{groups.map(({icon:Icon,title,description,action})=><article className="setting-row" key={title}><div className="setting-icon"><Icon size={20}/></div><div className="setting-copy"><h3>{title}</h3><p>{description}</p></div><button className="secondary-button">{action}</button></article>)}</div></div>;
}
