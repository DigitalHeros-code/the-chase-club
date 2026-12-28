'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import LoginPortal from '../../components/LoginPortal';

export default function LoginPage() {
  const router = useRouter();

  const handleComplete = (user) => {
    if (user?.role === 'admin') {
      router.push('/admin');
    } else {
      router.push('/');
    }
  };

  const handleCancel = () => {
    router.push('/');
  };

  return (
    <>
      <Navbar onOpenLogin={() => {}} />
      <main style={{ minHeight: '60vh' }} />
      <LoginPortal start="login" onComplete={handleComplete} onCancel={handleCancel} />
    </>
  );
}
