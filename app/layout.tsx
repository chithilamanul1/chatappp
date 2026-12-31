import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import SecurityGuard from "@/components/SecurityGuard";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Free E-Book Library",
  description: "Download free PDF textbooks, study guides, and e-books.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Library",
  },
  openGraph: {
    title: "Free E-Book Library",
    description: "Download free PDF textbooks, study guides, and e-books.",
    siteName: "E-Book Library",
    type: "website",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0d0d0f",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function(){
                try {
                  document.addEventListener('contextmenu', function(e){ e.preventDefault(); return false; }, true);
                  document.addEventListener('keydown', function(e){
                    var k = (e.key || '').toUpperCase();
                    var ctrl = e.ctrlKey || e.metaKey;
                    if (e.key === 'F12' || (ctrl && e.shiftKey && (k === 'I' || k === 'J' || k === 'C' || k === 'K')) || (ctrl && k === 'U')) {
                      e.preventDefault();
                      e.stopPropagation();
                      return false;
                    }
                  }, true);
                } catch(e){}
              })();
            `,
          }}
        />
      </head>
      <body className="bg-[#0d0d0f] overscroll-none select-none">
        <SecurityGuard />
        {children}
      </body>
    </html>
  );
}
