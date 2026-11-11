import '@/styles/globals.css';
import Head from 'next/head';

export default function App({ Component, pageProps }) {
  return (
    <>
      <Head>
        <title>AutoMechanix Workspace | Mechanic Workshop Management System</title>
        <meta
          name="description"
          content="Dual-sided marketplace for mechanic workshop discovery, transparent service & parts pricing, and real-time bay booking."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <Component {...pageProps} />
    </>
  );
}
