import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/auth";
import { ObjectId } from 'mongodb';
import { hashPassword } from "@/lib/auth-utils";

// Check if request is authenticated as admin
async function checkAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return { authorized: false, error: 'Unauthorized', status: 401, session };
  }
  const isAdmin = session.user.email === 'admin@example.com' || (session.user as any).username === 'admin';
  if (!isAdmin) {
    return { authorized: false, error: 'Forbidden', status: 403, session };
  }
  return { authorized: true, session };
}

export async function GET() {
  const adminCheck = await checkAdmin();
  if (!adminCheck.authorized) {
    return NextResponse.json({ error: adminCheck.error }, { status: adminCheck.status });
  }

  try {
    const client = await clientPromise;
    const db = client.db('wedding-planner');
    const users = await db.collection('users').find({}, { projection: { password: 0 } }).toArray();
    return NextResponse.json(users);
  } catch (error) {
    console.error('Failed to fetch users:', error);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const adminCheck = await checkAdmin();
  if (!adminCheck.authorized) {
    return NextResponse.json({ error: adminCheck.error }, { status: adminCheck.status });
  }

  try {
    const { name, username, email, password } = await request.json();
    
    if (!name || !username || !email || !password) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('wedding-planner');
    const usersCol = db.collection('users');

    // Check if user already exists
    const searchKey = username.toLowerCase();
    const emailKey = email.toLowerCase();
    const existingUser = await usersCol.findOne({
      $or: [
        { username: searchKey },
        { email: emailKey }
      ]
    });

    if (existingUser) {
      return NextResponse.json({ error: 'Username or email already exists' }, { status: 400 });
    }

    const hashedPassword = hashPassword(password);
    const result = await usersCol.insertOne({
      name,
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      password: hashedPassword,
      createdAt: new Date()
    });

    return NextResponse.json({ success: true, id: result.insertedId });
  } catch (error) {
    console.error('Failed to create user:', error);
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const adminCheck = await checkAdmin();
  if (!adminCheck.authorized) {
    return NextResponse.json({ error: adminCheck.error }, { status: adminCheck.status });
  }

  try {
    const { id, name, username, email, password } = await request.json();
    
    if (!id || !name || !username || !email) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('wedding-planner');
    const usersCol = db.collection('users');

    // Check if username/email already taken by someone else
    const searchKey = username.toLowerCase();
    const emailKey = email.toLowerCase();
    const existingUser = await usersCol.findOne({
      _id: { $ne: new ObjectId(id) },
      $or: [
        { username: searchKey },
        { email: emailKey }
      ]
    });

    if (existingUser) {
      return NextResponse.json({ error: 'Username or email already taken' }, { status: 400 });
    }

    const updateData: any = {
      name,
      username: username.toLowerCase(),
      email: email.toLowerCase()
    };

    if (password && password.trim() !== '') {
      updateData.password = hashPassword(password);
    }

    await usersCol.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to update user:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const adminCheck = await checkAdmin();
  if (!adminCheck.authorized) {
    return NextResponse.json({ error: adminCheck.error }, { status: adminCheck.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing user ID' }, { status: 400 });
    }

    // Prevent deleting oneself
    const currentUser = adminCheck.session?.user;
    if ((currentUser as any).id === id) {
      return NextResponse.json({ error: 'Cannot delete your own account' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('wedding-planner');
    const usersCol = db.collection('users');

    // Double check that we are not deleting the root admin
    const userToDelete = await usersCol.findOne({ _id: new ObjectId(id) });
    if (userToDelete?.username === 'admin') {
      return NextResponse.json({ error: 'Cannot delete the primary admin account' }, { status: 400 });
    }

    await usersCol.deleteOne({ _id: new ObjectId(id) });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete user:', error);
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 });
  }
}
