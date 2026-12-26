'use client';

import React from 'react';
import Link from 'next/link';
import LegalShell, { GrievanceOfficer } from '../../components/LegalShell';
import { LEGAL } from '../../lib/legal';

export default function TermsPage() {
  return (
    <LegalShell eyebrow="The rules" title="Terms of Use">
      <p>
        These terms apply to thechaseclub.in, club runs, club games, Hybrid and Chase Club Connect, run by {LEGAL.operator}. By using the site
        you agree to them and to our <Link href="/privacy" className="tc-link">Privacy Policy</Link>.
      </p>

      <h2>1. Runs and games</h2>
      <ul>
        <li>Running and outdoor games carry real risks. Take part only if you are fit to, follow the run lead and local traffic rules, and tell us about anything we should know.</li>
        <li>For paid runs, your place is confirmed only when Club Admin approves your registration.</li>
        <li>Club Admin can decline or cancel a registration, for example after a safety report.</li>
      </ul>

      <h2 id="connect">2. Chase Club Connect</h2>
      <p>Connect helps members meet running buddies, friends or dates at club runs and in small open plans. To use it:</p>
      <ul>
        <li>You must be 18 or older, and the details you give (name, birth date, photos) must be true and your own.</li>
        <li>You must pass verification. Verification means a real person matched your live selfie to your photos (and, when switched on, a phone and DigiLocker age check). It is <b>not</b> a background or criminal-record check. Always use your own judgement.</li>
        <li>One person, one profile.</li>
      </ul>

      <h3>Connect rules</h3>
      <ol>
        <li>Respect a no. One pass, one unanswered message or one declined request is an answer.</li>
        <li>Meet first in public: at a club run, or at a busy place you both know. The exact meet point of a plan is shared only with people the host accepts.</li>
        <li>No harassment, threats, hate, sexual messages or images nobody asked for, and no stalking, on or off the app.</li>
        <li>No asking for or sending money, OTPs, bank or UPI details, and no selling or promoting anything.</li>
        <li>No screening people by religion, caste, community, income or looks. Plans that do are removed.</li>
        <li>Don’t share screenshots of other people’s profiles or chats outside Connect.</li>
        <li>No fake profiles, other people’s photos, or pretending to be someone else.</li>
      </ol>

      <h3>Reports, blocks and pauses</h3>
      <p>
        Every profile, plan and chat has Report and Block. Blocking is instant and silent. Club Admin reviews reports and can pause or
        remove a profile, and may ban someone from club runs. Where there is a risk to anyone’s safety we may share information with the
        police. If you are in danger, call 112.
      </p>

      <h2 id="hybrid">3. Hybrid</h2>
      <ul>
        <li>You need a Chase ID, approved by the club, to post a plan or ask to join one. You must be 18 or older, the details and photos must be true and your own, and one person can hold one ID.</li>
        <li>The blue tick means a live selfie matched the photos. It is not a background check, a fitness check or a medical clearance. Members choose their own partners and train at their own risk.</li>
        <li>Keep phone numbers, handles and links out of plans and requests. Meet the first time in a public place, and never pay anyone here for a race ticket.</li>
        <li>Women-only plans are open only to people who race in the women’s category.</li>
        <li>Anyone can report or block. Club Admin can take down a plan, or suspend or reject an ID.</li>
        <li>Races such as HYROX, Yoddha and Devils Circuit are run by their own organisers. We are not connected with them and do not sell their tickets. Dates here can change; always confirm them on the official site.</li>
      </ul>

      <h2>4. Your content</h2>
      <p>
        You keep ownership of the photos and words you add. You let us show them to other members inside Connect and Hybrid, only to run the
        service. We remove them when you delete your profile. Do not upload anything you don’t have the right to share.
      </p>

      <h2>5. Our part</h2>
      <ul>
        <li>We work hard to keep the club safe, but we cannot promise how any member will behave. Members are responsible for their own actions.</li>
        <li>We may change, pause or close any part of the site, including Connect.</li>
        <li>Nothing in these terms limits rights you have under Indian consumer law.</li>
      </ul>

      <h2>6. Law and complaints</h2>
      <p>
        These terms are governed by the laws of India, and the courts in {LEGAL.city} have jurisdiction. Please raise any complaint,
        including about content or another member, with our Grievance Officer first.
      </p>
      <GrievanceOfficer />
    </LegalShell>
  );
}
