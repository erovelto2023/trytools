import { NextResponse } from 'next/server';
import { Proposal } from '@/planner/types/proposal';
import { getPlannerSession } from "@/planner/auth";
import { plannerDb } from '@/planner/lib/db';

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    
    const proposals = await db.collection('proposals').find({ userId: session.user.id }).toArray();
    return NextResponse.json(proposals);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch proposals' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const proposal: Proposal = await request.json();
    
    if (!proposal.createdAt) {
      proposal.createdAt = new Date();
    }
    
    const proposalData = {
      ...proposal,
      userId: session.user.id
    };
    
    const { _id, ...dataToInsert } = proposalData;
    
    const result = await db.collection('proposals').insertOne(dataToInsert);
    return NextResponse.json({ ...dataToInsert, _id: result.insertedId.toString() });
  } catch (error) {
    console.error('Failed to create proposal:', error);
    return NextResponse.json({ error: 'Failed to create proposal' }, { status: 500 });
  }
}
