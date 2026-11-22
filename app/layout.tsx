import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { template: "%s | Pomodash", default: "Pomodash — Stay Focused" },
  description:
    "A calm Pomodoro timer with tasks, weekly stats and streaks that follow your time zone.",
  authors: [{ name: "Adarsh Raut", url: "https://adarshraut.vercel.app" }],
  creator: "Adarsh Raut",
  // The app ships its own light/dark themes. Dark Reader rewrites SVG attributes
  // before React hydrates, which triggers hydration warnings and mutes colours.
  other: { "darkreader-lock": "true" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('theme') || 'dark';
                  document.documentElement.setAttribute('data-theme', theme);
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="antialiased font-sans">{children}</body>
    </html>
  );
}
