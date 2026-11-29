import '@/styles/globals.css';
import Head from 'next/head';

export default function App({ Component, pageProps }) {
  return (
    <>
      <Head>
        <title>AutoMechanix OS | Vehicle Rental &amp; Repair Management System</title>
        <meta
          name="description"
          content="Unified Vehicle Rental & Certified Automotive Repair Management System with fleet dispatch, bay scheduling, digital vehicle inspections, parts inventory, and interactive hub discovery."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#090D16" />
      </Head>
      <Component {...pageProps} />
    </>
  );
}
