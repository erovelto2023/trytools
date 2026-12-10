import { NextResponse } from 'next/server';
import { getPlannerSession } from "@/planner/auth";
import { ObjectId } from 'mongodb';
import { defaultAirports, defaultAirlines } from './airports-seed';
import { plannerDb } from '@/planner/lib/db';

// Default initial seeds

export async function GET(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'all';
    const userId = session.user.id;

    const db = await plannerDb();

    if (type === 'expenses') {
      const expenses = await db.collection('honeymoon_expenses').find({ userId }).toArray();
      return NextResponse.json(expenses);
    }

    if (type === 'tasks') {
      const tasks = await db.collection('honeymoon_tasks').find({ userId }).toArray();
      return NextResponse.json(tasks);
    }

    if (type === 'docs') {
      const docs = await db.collection('honeymoon_docs').find({ userId }).toArray();
      return NextResponse.json(docs);
    }

    if (type === 'settings') {
      const settings = await db.collection('honeymoon_settings').findOne({ userId });
      return NextResponse.json(settings);
    }

    if (type === 'destinations') {
      const destinations = await db.collection('honeymoon_destinations').find({ userId }).toArray();
      return NextResponse.json(destinations);
    }

    if (type === 'excursions') {
      const excursions = await db.collection('honeymoon_excursions').find({ userId }).toArray();
      return NextResponse.json(excursions);
    }

    if (type === 'research') {
      const research = await db.collection('honeymoon_research').find({ userId }).toArray();
      return NextResponse.json(research);
    }

    if (type === 'itinerary') {
      const itinerary = await db.collection('honeymoon_itinerary').find({ userId }).toArray();
      return NextResponse.json(itinerary);
    }

    if (type === 'packing') {
      const packing = await db.collection('honeymoon_packing').find({ userId }).toArray();
      return NextResponse.json(packing);
    }

    if (type === 'quiz') {
      const quiz = await db.collection('honeymoon_quiz').findOne({ userId });
      return NextResponse.json(quiz || { vibe: 'Relaxation', budget: 'Comfort', season: 'Spring/Summer' });
    }

    if (type === 'airports') {
      const airports = await db.collection('honeymoon_airports').find({ userId }).toArray();
      if (airports.length === 0) {
        await db.collection('honeymoon_airports').insertMany(defaultAirports.map(a => ({ ...a, userId })));
        return NextResponse.json(await db.collection('honeymoon_airports').find({ userId }).toArray());
      }
      return NextResponse.json(airports);
    }

    if (type === 'airlines') {
      const airlines = await db.collection('honeymoon_airlines').find({ userId }).toArray();
      if (airlines.length === 0) {
        await db.collection('honeymoon_airlines').insertMany(defaultAirlines.map(a => ({ ...a, userId })));
        return NextResponse.json(await db.collection('honeymoon_airlines').find({ userId }).toArray());
      }
      return NextResponse.json(airlines);
    }

    // Default fetch all aggregated for optimal one-shot page mounting
    const [expenses, tasks, docs, quiz, settings, destinations, research, itinerary, packing, excursions, airports, airlines] = await Promise.all([
      db.collection('honeymoon_expenses').find({ userId }).toArray(),
      db.collection('honeymoon_tasks').find({ userId }).toArray(),
      db.collection('honeymoon_docs').find({ userId }).toArray(),
      db.collection('honeymoon_quiz').findOne({ userId }),
      db.collection('honeymoon_settings').findOne({ userId }),
      db.collection('honeymoon_destinations').find({ userId }).toArray(),
      db.collection('honeymoon_research').find({ userId }).toArray(),
      db.collection('honeymoon_itinerary').find({ userId }).toArray(),
      db.collection('honeymoon_packing').find({ userId }).toArray(),
      db.collection('honeymoon_excursions').find({ userId }).toArray(),
      db.collection('honeymoon_airports').find({ userId }).toArray(),
      db.collection('honeymoon_airlines').find({ userId }).toArray(),
    ]);

    // Seed airports/airlines if empty (reference data, not trip data)
    let finalAirports = airports;
    if (airports.length === 0) {
      await db.collection('honeymoon_airports').insertMany(defaultAirports.map(a => ({ ...a, userId })));
      finalAirports = await db.collection('honeymoon_airports').find({ userId }).toArray();
    }
    let finalAirlines = airlines;
    if (airlines.length === 0) {
      await db.collection('honeymoon_airlines').insertMany(defaultAirlines.map(a => ({ ...a, userId })));
      finalAirlines = await db.collection('honeymoon_airlines').find({ userId }).toArray();
    }

    return NextResponse.json({
      expenses,
      tasks,
      docs,
      quiz: quiz || { vibe: 'Relaxation', budget: 'Comfort', season: 'Spring/Summer' },
      settings,
      destinations,
      research,
      itinerary,
      packing,
      excursions,
      airports: finalAirports,
      airlines: finalAirlines
    });

  } catch (error) {
    console.error('Honeymoon API GET Error:', error);
    return NextResponse.json({ error: 'Failed to retrieve honeymoon items' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const userId = session.user.id;

    const db = await plannerDb();
    const body = await request.json();

    if (type === 'quiz') {
      await db.collection('honeymoon_quiz').updateOne(
        { userId },
        { $set: { userId, vibe: body.vibe, budget: body.budget, season: body.season } },
        { upsert: true }
      );
      return NextResponse.json({ success: true });
    }

    if (type === 'settings') {
      await db.collection('honeymoon_settings').updateOne(
        { userId },
        { $set: { 
          userId, 
          partnerA: body.partnerA || '', 
          partnerB: body.partnerB || '', 
          baseCurrency: body.baseCurrency || 'USD', 
          customCategories: body.customCategories || [], 
          startDate: body.startDate || '', 
          endDate: body.endDate || '', 
          destination: body.destination || '' 
        } },
        { upsert: true }
      );
      const settings = await db.collection('honeymoon_settings').findOne({ userId });
      return NextResponse.json(settings);
    }

    if (type === 'expenses') {
      const expenseData = {
        userId,
        category: body.category || 'General',
        name: body.name || 'Custom Item',
        estimated: Number(body.estimated || 0),
        actual: Number(body.actual || 0),
        contributor: body.contributor || '',
        contribution: Number(body.contribution || 0)
      };
      const result = await db.collection('honeymoon_expenses').insertOne(expenseData);
      return NextResponse.json({ ...expenseData, _id: result.insertedId.toString() });
    }

    if (type === 'tasks') {
      const taskData = {
        userId,
        timeline: body.timeline || '6+ months out',
        text: body.text || 'New task',
        completed: false
      };
      const result = await db.collection('honeymoon_tasks').insertOne(taskData);
      return NextResponse.json({ ...taskData, _id: result.insertedId.toString() });
    }

    if (type === 'docs') {
      const docData = {
        userId,
        name: body.name || 'New Document',
        type: body.type || 'Other',
        dateAdded: new Date().toISOString().split('T')[0],
        secureUrl: body.secureUrl || '#'
      };
      const result = await db.collection('honeymoon_docs').insertOne(docData);
      return NextResponse.json({ ...docData, _id: result.insertedId.toString() });
    }

    if (type === 'destinations') {
      const destData = {
        userId,
        name: body.name || 'New Destination',
        season: body.season || 'Spring/Summer',
        visaRequired: body.visaRequired || 'No',
        flightHours: body.flightHours || '5',
        safetyNotes: body.safetyNotes || 'None',
        score: Number(body.score || 5),
        notes: body.notes || '',
        status: body.status || 'researching',
        youtubeVideos: body.youtubeVideos || [],
        bestMonths: body.bestMonths || '',
        language: body.language || '',
        localCurrency: body.localCurrency || '',
        plugType: body.plugType || '',
        tippingNotes: body.tippingNotes || '',
        safetyRank: body.safetyRank || ''
      };
      const result = await db.collection('honeymoon_destinations').insertOne(destData);
      return NextResponse.json({ ...destData, _id: result.insertedId.toString() });
    }

    if (type === 'excursions') {
      const excursionData = {
        userId,
        destinationName: body.destinationName || '',
        title: body.title || 'New Excursion',
        address: body.address || '',
        phoneNumber: body.phoneNumber || '',
        website: body.website || '',
        email: body.email || '',
        price: Number(body.price || 0),
        notes: body.notes || '',
        youtubeVideos: body.youtubeVideos || [],
        images: body.images || [],
        otherInfo: body.otherInfo || ''
      };
      const result = await db.collection('honeymoon_excursions').insertOne(excursionData);
      return NextResponse.json({ ...excursionData, _id: result.insertedId.toString() });
    }

    if (type === 'research') {
      const researchData = {
        userId,
        category: body.category || 'flights',
        optionNumber: Number(body.optionNumber || 1),
        title: body.title || 'New Comparison Option',
        cost: Number(body.cost || 0),
        amenities: body.amenities || '',
        cancellationTerms: body.cancellationTerms || '',
        pros: body.pros || '',
        cons: body.cons || '',
        status: body.status || 'comparing',
        // flights specific
        airportWebsite: body.airportWebsite || '',
        phoneNumber: body.phoneNumber || '',
        baggageAllowance: body.baggageAllowance || '',
        terminalInfo: body.terminalInfo || '',
        layoverDetails: body.layoverDetails || '',
        bookingLink: body.bookingLink || '',
        // lodging specific
        website: body.website || '',
        email: body.email || '',
        checkInTime: body.checkInTime || '',
        checkOutTime: body.checkOutTime || '',
        roomType: body.roomType || '',
        breakfastIncluded: body.breakfastIncluded || false,
        cancellationDeadline: body.cancellationDeadline || '',
        depositStatus: body.depositStatus || '',
        address: body.address || ''
      };
      const result = await db.collection('honeymoon_research').insertOne(researchData);
      return NextResponse.json({ ...researchData, _id: result.insertedId.toString() });
    }

    if (type === 'itinerary') {
      const itineraryData = {
        userId,
        dayNumber: Number(body.dayNumber || 1),
        timeOfDay: body.timeOfDay || 'Morning',
        activityType: body.activityType || 'excursion',
        title: body.title || 'New Activity',
        cost: Number(body.cost || 0),
        notes: body.notes || '',
        reservationCode: body.reservationCode || '',
        excitementRating: Number(body.excitementRating || 5)
      };
      const result = await db.collection('honeymoon_itinerary').insertOne(itineraryData);
      return NextResponse.json({ ...itineraryData, _id: result.insertedId.toString() });
    }

    if (type === 'packing') {
      const packingData = {
        userId,
        traveler: body.traveler || 'partnerA',
        category: body.category || 'clothing',
        itemName: body.itemName || 'New Item',
        packed: false
      };
      const result = await db.collection('honeymoon_packing').insertOne(packingData);
      return NextResponse.json({ ...packingData, _id: result.insertedId.toString() });
    }

    if (type === 'airports') {
      const airportData = { userId, state: body.state || '', city: body.city || '', name: body.name || 'New Airport', code: body.code || '', website: body.website || '', phone: body.phone || '', notes: body.notes || '' };
      const result = await db.collection('honeymoon_airports').insertOne(airportData);
      return NextResponse.json({ ...airportData, _id: result.insertedId.toString() });
    }

    if (type === 'airlines') {
      const airlineData = { userId, name: body.name || 'New Airline', headquarters: body.headquarters || '', website: body.website || '', phone: body.phone || '', notes: body.notes || '' };
      const result = await db.collection('honeymoon_airlines').insertOne(airlineData);
      return NextResponse.json({ ...airlineData, _id: result.insertedId.toString() });
    }

    return NextResponse.json({ error: 'Invalid type parameter' }, { status: 400 });
  } catch (error) {
    console.error('Honeymoon API POST Error:', error);
    return NextResponse.json({ error: 'Failed to create honeymoon item' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const userId = session.user.id;

    const db = await plannerDb();
    const body = await request.json();

    const { _id, userId: bodyUserId, ...dataToUpdate } = body;

    // Settings uses userId and does not require an _id field in PUT
    if (type === 'settings') {
      await db.collection('honeymoon_settings').updateOne(
        { userId },
        { $set: dataToUpdate }
      );
      return NextResponse.json({ success: true });
    }

    if (!_id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 });
    }

    const collectionName = 
      type === 'expenses' ? 'honeymoon_expenses' : 
      type === 'tasks' ? 'honeymoon_tasks' : 
      type === 'docs' ? 'honeymoon_docs' : 
      type === 'destinations' ? 'honeymoon_destinations' :
      type === 'excursions' ? 'honeymoon_excursions' :
      type === 'research' ? 'honeymoon_research' :
      type === 'itinerary' ? 'honeymoon_itinerary' :
      type === 'packing' ? 'honeymoon_packing' :
      type === 'airports' ? 'honeymoon_airports' :
      type === 'airlines' ? 'honeymoon_airlines' : null;

    if (!collectionName) {
      return NextResponse.json({ error: 'Invalid type parameter' }, { status: 400 });
    }

    // Dynamic numeric casting for validation
    if (type === 'expenses') {
      if (dataToUpdate.estimated !== undefined) dataToUpdate.estimated = Number(dataToUpdate.estimated);
      if (dataToUpdate.actual !== undefined) dataToUpdate.actual = Number(dataToUpdate.actual);
      if (dataToUpdate.contribution !== undefined) dataToUpdate.contribution = Number(dataToUpdate.contribution);
    } else if (type === 'destinations') {
      if (dataToUpdate.score !== undefined) dataToUpdate.score = Number(dataToUpdate.score);
    } else if (type === 'excursions') {
      if (dataToUpdate.price !== undefined) dataToUpdate.price = Number(dataToUpdate.price);
    } else if (type === 'research') {
      if (dataToUpdate.cost !== undefined) dataToUpdate.cost = Number(dataToUpdate.cost);
      if (dataToUpdate.optionNumber !== undefined) dataToUpdate.optionNumber = Number(dataToUpdate.optionNumber);
    } else if (type === 'itinerary') {
      if (dataToUpdate.dayNumber !== undefined) dataToUpdate.dayNumber = Number(dataToUpdate.dayNumber);
      if (dataToUpdate.cost !== undefined) dataToUpdate.cost = Number(dataToUpdate.cost);
      if (dataToUpdate.excitementRating !== undefined) dataToUpdate.excitementRating = Number(dataToUpdate.excitementRating);
    }

    const result = await db.collection(collectionName).updateOne(
      { _id: new ObjectId(_id), userId },
      { $set: dataToUpdate }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Item not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Honeymoon API PUT Error:', error);
    return NextResponse.json({ error: 'Failed to update honeymoon item' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const id = searchParams.get('id');
    const userId = session.user.id;

    if (!id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 });
    }

    const collectionName = 
      type === 'expenses' ? 'honeymoon_expenses' : 
      type === 'tasks' ? 'honeymoon_tasks' : 
      type === 'docs' ? 'honeymoon_docs' : 
      type === 'destinations' ? 'honeymoon_destinations' :
      type === 'excursions' ? 'honeymoon_excursions' :
      type === 'research' ? 'honeymoon_research' :
      type === 'itinerary' ? 'honeymoon_itinerary' :
      type === 'packing' ? 'honeymoon_packing' :
      type === 'airports' ? 'honeymoon_airports' :
      type === 'airlines' ? 'honeymoon_airlines' : null;

    if (!collectionName) {
      return NextResponse.json({ error: 'Invalid type parameter' }, { status: 400 });
    }

    const db = await plannerDb();

    const result = await db.collection(collectionName).deleteOne({
      _id: new ObjectId(id),
      userId
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Item not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Honeymoon API DELETE Error:', error);
    return NextResponse.json({ error: 'Failed to delete honeymoon item' }, { status: 500 });
  }
}
