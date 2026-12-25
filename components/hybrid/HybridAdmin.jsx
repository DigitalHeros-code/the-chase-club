'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Dumbbell } from 'lucide-react';
import { useConnectApi } from '../connect/shared';

// Admin portal section: how Hybrid is doing. The work itself (club sessions,
// taking calls down, reports) happens on the Hybrid page, signed in as admin.
export default function HybridAdmin() {
  const api = useConnectApi();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/api/hybrid').then((res) => (res.success ? setData(res) : setError(res.error)));
  }, [api]);

  return (
    <section className="admin-card neu-card" id="hybrid">
      <div className="card-title-row">
        <div className="badge-ink badge-accent"><Dumbbell size={17} /></div>
        <h2>Hybrid</h2>
      </div>
      {error && <p className="ticket-error" role="alert">{error}</p>}
      {data?.role === 'admin' && (
        <p className="card-hint">
          {data.idCount} Chase IDs, {data.board.length} open calls, <b>{data.reports.length} open reports</b>.
        </p>
      )}
      <Link href={data?.reports?.length ? '/hybrid?view=reports' : '/hybrid'} className="btn btn-accent">
        {data?.reports?.length ? 'Review reports' : 'Open Hybrid'}
      </Link>
    </section>
  );
}
