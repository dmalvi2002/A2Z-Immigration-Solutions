"use client";

// File: /components/Blog/HelpCTA.tsx
import React from "react";
import Link from "next/link";

const BookTimeCTA = () => {
  return (
    <div className="pb-10">
      <div className=" mt-8 p-6 text-center">
        <h2 className="mb-2 bg-gradient-to-r from-sky-500 via-sky-700 to-sky-800  bg-clip-text text-3xl font-bold text-transparent sm:text-3xl md:text-4xl lg:text-5xl">
          Let's book a time to chat
        </h2>
        <div className="flex justify-center">
          <Link
            href="/get-in-touch"
            className="mt-3 block w-64 rounded-lg bg-gradient-to-r from-sky-500 to-sky-800 px-4 py-2 text-center text-white transition-colors duration-200 hover:brightness-110"
          >
            Book an appointment
          </Link>
        </div>
      </div>
      <div className=" mt-8 p-6 text-center">
        <h2 className="mb-2 bg-gradient-to-r from-sky-500 via-sky-700 to-sky-800  bg-clip-text text-3xl font-bold text-transparent sm:text-3xl md:text-4xl lg:text-5xl">
          Find out if we’re the right match for you
        </h2>
        <p className="mb-2 bg-gradient-to-r from-sky-600/80 via-sky-700/80 to-sky-800/80  bg-clip-text text-lg font-bold text-transparent">
          Call us today: +44 7441398273, contact us or book a consultation
          below.
        </p>
        <div className="flex justify-center">
          <Link
            href="/get-in-touch"
            className="mt-3 block w-44 rounded-lg bg-gradient-to-r from-sky-500 to-sky-800 px-4 py-2 text-center text-white transition-colors duration-200  hover:brightness-110"
          >
            Get in touch
          </Link>
        </div>
      </div>
    </div>
  );
};

export default BookTimeCTA;
