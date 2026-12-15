import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json(
    {
      rules: [
        { pathPattern: '/api/actions/audit*', apiPath: '/api/actions/audit*' },
      ],
    },
    {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept-Encoding',
      },
    }
  );
}
