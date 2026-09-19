import { NextResponse } from 'next/server';
import { verifyAdminCredentials } from '../../../../lib/adminAuth';

export async function POST(request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    const result = verifyAdminCredentials(email, password);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 401 });
    }

    const token = 'chase_admin_session_' + Date.now();
    return NextResponse.json({ success: true, token, user: result.user });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
