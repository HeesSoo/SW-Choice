import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongodb";
import { Client } from "@/models/Client";

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const clients = await Client.find().sort({ name: 1 });
    return NextResponse.json(clients);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch clients" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const client = await Client.create(body);
    return NextResponse.json(client, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to create client" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();

    // 배열인지 확인
    if (Array.isArray(body)) {
      const results = {
        created: [] as any[],
        updated: [] as any[],
        errors: [] as any[],
      };

      for (const item of body) {
        try {
          if (item._id) {
            // 업데이트
            const { _id, ...updateData } = item;
            const updated = await Client.findByIdAndUpdate(_id, updateData, { new: true });
            results.updated.push(updated);
          } else {
            // 생성
            const created = await Client.create(item);
            results.created.push(created);
          }
        } catch (error: any) {
          results.errors.push({ item, error: error.message });
        }
      }

      return NextResponse.json(results);
    } else {
      // 단일 항목 처리
      const { _id, ...updateData } = body;

      if (_id) {
        const client = await Client.findByIdAndUpdate(_id, updateData, { new: true });
        return NextResponse.json(client);
      } else {
        const created = await Client.create(body);
        return NextResponse.json(created, { status: 201 });
      }
    }
  } catch (error) {
    return NextResponse.json({ error: "Failed to update client" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    await Client.findByIdAndDelete(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Failed to delete client" }, { status: 500 });
  }
}