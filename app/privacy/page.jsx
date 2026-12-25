'use client';

import React from 'react';
import Link from 'next/link';
import LegalShell, { GrievanceOfficer } from '../../components/LegalShell';
import { LEGAL } from '../../lib/legal';

// Privacy notice under the Digital Personal Data Protection Act, 2023 and
// its Rules. It describes what the code actually does; when the code
// changes what it keeps, change this page too.
export default function PrivacyPage() {
  return (
    <LegalShell eyebrow="Your data" title="Privacy Policy">
      <p>
        {LEGAL.operator} (“we”, “the club”) runs thechaseclub.in, its club games, Hybrid and Chase Club Connect. This page explains what
        personal data we collect, why, how long we keep it, who else handles it, and your rights under India’s Digital Personal
        Data Protection Act, 2023 (DPDP Act). We are the Data Fiduciary for this data.
      </p>

      <h2>1. What we collect and why</h2>
      <table className="legal-table">
        <thead><tr><th>Data</th><th>Why</th><th>How long we keep it</th></tr></thead>
        <tbody>
          <tr><td>Account: name, email, password (stored only as a one-way hash), phone, Instagram handle, pace, preferred event, and your sign-up answers (age group, gender, area, why you’re coming)</td><td>To sign you in and run your club membership. Sign-up answers are seen one by one only by Club Admin; the site and our partner page only ever show totals (for example the share of members aged 22–25), and only once at least 20 people have answered</td><td>Until you ask us to delete your account</td></tr>
          <tr><td>Run registration: WhatsApp number, Instagram, emergency contact number, gender, payment screenshot (paid runs), your Track choice</td><td>To approve you for a run, keep it safe, and contact you or your emergency contact if something goes wrong</td><td>As part of the club’s run log; payment screenshots and emergency numbers can be deleted on request after the run</td></tr>
          <tr><td>Live location: your position in a club game, and the run crew’s position on run day (only while switched on)</td><td>So players, organisers and approved runners can find each other</td><td>Only while it is being shared; it is not kept afterwards</td></tr>
          <tr><td>Chase ID (Hybrid): first name, photo, gender, area, level, training times, races done, strengths and goal; your phone number and an emergency contact number</td><td>To show your card to other Chase ID holders and hosts, to reach you or your emergency contact if something goes wrong, and to stop one number holding many IDs</td><td>Until you delete your Chase ID (Hybrid → My ID → Delete). A suspended ID is kept while it is suspended</td></tr>
          <tr><td>Hybrid calls, requests and team room messages</td><td>To help you find a partner and plan the session</td><td>Deleted about 30 days after the date of the call; calls you host and requests you sent also go when you delete your Chase ID</td></tr>
          <tr><td>Connect profile: first name, birth date (others see only your age), gender and who you’d like to meet, area, bio, pace, likes, quiz answers, intent, photos</td><td>To show your profile to other verified members and suggest matches</td><td>Until you delete your Connect profile (Connect → Safety → Delete)</td></tr>
          <tr><td>Track 2 answers at run registration (things like pace, smoking, age range you’d like to meet)</td><td>To suggest up to 3 people at that run</td><td>Until you delete your Connect profile</td></tr>
          <tr><td>Verification pictures: stills from the live selfie (or the pose selfie)</td><td>So Club Admin can check you are a real person who matches your photos</td><td>Deleted as soon as Club Admin approves or rejects them</td></tr>
          <tr><td>Phone check: a one-way fingerprint of your number and its last two digits</td><td>To stop one number running many profiles</td><td>Until you delete your Connect profile</td></tr>
          <tr><td>DigiLocker age check: your birth date and a one-way fingerprint of your DigiLocker account</td><td>To confirm you are 18+ and stop one DigiLocker account confirming many profiles</td><td>Until you delete your Connect profile</td></tr>
          <tr><td>Connect hellos, connections and their chats</td><td>To let verified members say hello and chat once both agree. You can hide yourself from the People list at any time</td><td>Until you end the connection (the chat is deleted straight away) or delete your Connect profile</td></tr>
          <tr><td>Matches, likes/passes and chat messages</td><td>To run matching and the 48-hour chat</td><td>Chats are deleted within 30 days after they close; the rest when you delete your Connect profile</td></tr>
          <tr><td>Open plans you host or ask to join, and ratings after a plan</td><td>To run plans and keep them safe</td><td>Until you delete your Connect profile</td></tr>
          <tr><td>Reports and blocks</td><td>To keep members safe and act on bad behaviour</td><td>Up to 1 year after a report is resolved; a paused profile is kept while it is paused so the person cannot simply come back</td></tr>
        </tbody>
      </table>

      <h2>2. What we never collect</h2>
      <ul>
        <li>We never ask you to upload Aadhaar, PAN or any ID document, and we never see or store your Aadhaar number. The DigiLocker check shares only your birth date with us, after you agree on DigiLocker’s own screen.</li>
        <li>We never filter, sort or judge anyone by religion, caste, community, income or looks.</li>
        <li>We do not sell your data or use it for advertising.</li>
      </ul>

      <h2>3. Who sees what</h2>
      <ul>
        <li><b>Other Connect members</b> see your Connect profile (first name, age, area, photos, bio, likes, pace, personality label, verified badge) only after you are verified. They never see your email, phone number, birth date or exact location. The exact meet point of a plan is shown only to people the host accepts.</li>
        <li><b>Hybrid:</b> calls are public, but only Chase ID holders see who is hosting. Your card never shows your phone number, emergency contact, email or gender to other members. The exact meeting point and the team room are only for the host and the people they accept; for club sessions, that includes Club Admin.</li>
        <li><b>Club Admin</b> sees what is needed to run the club and keep it safe: your account, registrations, Chase ID with its phone and emergency numbers, Hybrid calls and requests, verification pictures (until decided), and reports.</li>
        <li><b>Service providers</b> who process data for us, only to run the site: Vercel (hosting), Upstash (database), Google (sending email through Gmail), Twilio (sending the phone-check SMS, when switched on) and DigiLocker / National e-Governance Division (age check, when switched on). Some of these store data outside India; they are bound to protect it.</li>
        <li><b>Police or courts</b>, if the law requires it, or to protect someone in danger.</li>
      </ul>

      <h2>4. Consent</h2>
      <p>
        When you create an account, or register for a run (which creates one for you), you agree to this policy. Connect asks for your explicit consent (a tick box, recorded with the
        date) when you make your profile, and again before each verification step. You can withdraw consent at any time: deleting your Connect profile withdraws it for Connect and erases
        that data straight away; for your club account, message the Grievance Officer below. Withdrawing does not affect what was done
        before.
      </p>

      <h2>5. Your rights</h2>
      <p>Under the DPDP Act you can:</p>
      <ul>
        <li>ask for a summary of the personal data we hold about you and who we shared it with;</li>
        <li>ask us to correct, complete or update it (most of it you can edit yourself);</li>
        <li>ask us to erase it (Connect data you can erase yourself, instantly);</li>
        <li>nominate someone to use these rights for you if you die or cannot act;</li>
        <li>complain to our Grievance Officer, and if you are not satisfied, to the Data Protection Board of India.</li>
      </ul>

      <h2>6. Age</h2>
      <p>
        Hybrid and Chase Club Connect are only for people 18 and over. If we learn that someone under 18 is using either, we close their
        profile and erase their photos. Club runs and games: if you are under 18, a parent or guardian must register for you and agree
        to this policy on your behalf.
      </p>

      <h2>7. Security</h2>
      <p>
        Passwords are stored only as one-way hashes. Connect photos are served only through short-lived private links. Data travels over
        HTTPS. If a breach puts your data at risk, we will tell you and the Data Protection Board as the law requires.
      </p>

      <h2>8. Changes</h2>
      <p>If we change this policy in a way that matters, we will show it on the site and, for Connect, ask you to agree again.</p>

      <h2>9. Contact</h2>
      <GrievanceOfficer />
      <p>Read the <Link href="/terms" className="tc-link">Terms of Use and Connect rules</Link>.</p>
    </LegalShell>
  );
}
