import { NextResponse } from "next/server";
import { z } from "zod";
import { RECEIPTS_BUCKET } from "@/lib/reimbursements/member";
import { createClient } from "@/lib/supabase/server";

// Opens the receipt of an expense claim (card #130): the member's own, or any
// for treasurer, chair and auditor. The database decides with the session of
// the person asking; the link it gives is valid for one minute only.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new NextResponse(null, { status: 404 });

  const supabase = await createClient();
  const { data: claim, error } = await supabase.from("reimbursements").select("receipt_path").eq("id", id).maybeSingle();
  if (error || !claim) return new NextResponse(null, { status: 404 });

  const signed = await supabase.storage.from(RECEIPTS_BUCKET).createSignedUrl(claim.receipt_path, 60);
  if (signed.error) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(signed.data.signedUrl, {
    status: 303,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
