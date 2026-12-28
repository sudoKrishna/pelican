import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pelican",
  description: "Daily milestones with an iOS Editorial dashboard.",
  icons: {
    icon: "/pelican-logo.jpg",
    apple: "/pelican-logo.jpg",
    shortcut: "/pelican-logo.jpg",
  },
};

const themeScript = `(function(){try{var t=localStorage.getItem('pelican-theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
