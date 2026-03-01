import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Intel GPU Monitor | Premium Dashboard',
    description: 'Pro-grade real-time monitoring for Intel GPUs',
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en">
            <body>{children}</body>
        </html>
    );
}
