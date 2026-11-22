import '@/styles/globals.css';
import Head from 'next/head';

export default function App({ Component, pageProps }) {
  return (
    <>
      <Head>
        <title>AutoMechanix OS | Vehicle Rental &amp; Repair Management System</title>
        <meta
          name="description"
          content="Complete dual-sided Vehicle Rental & Automotive Repair Management System with fleet dispatch, bay scheduling, digital vehicle inspections, parts inventory, and interactive hub discovery."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.svg" />
      </Head>
      <Component {...pageProps} />
    </>
  );
}
