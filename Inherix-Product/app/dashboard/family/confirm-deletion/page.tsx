"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, AlertTriangle, ArrowLeft, ShieldCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/inherix/button";
import { Card, CardContent } from "@/components/inherix/card";
import { confirmNomineeDeletion } from "@/lib/nominees";

function ConfirmDeletionContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError("No deletion token provided in the link.");
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function execute() {
      try {
        const result = await confirmNomineeDeletion(token);
        if (!cancelled) {
          setSuccess(result.message || "You successfully deleted this nominee.");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to confirm nominee deletion.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void execute();

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <CardContent className="p-8 text-center">
      {loading ? (
        <div className="space-y-4 py-6">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#163B8C]" />
          <p className="text-sm font-medium text-slate-600">Processing deletion request...</p>
        </div>
      ) : success ? (
        <div className="space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Deletion Confirmed</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 font-medium">
              {success}
            </p>
          </div>
          <div className="pt-4">
            <Button asChild className="w-full bg-[#163B8C] hover:bg-blue-900 text-white rounded-xl py-2.5">
              <Link href="/dashboard/family">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Return to Nominees & Family
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-600 border border-amber-200">
            <AlertTriangle className="h-10 w-10" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Unable to Delete Nominee</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {error ?? "This confirmation link is invalid or has expired."}
            </p>
          </div>
          <div className="pt-4">
            <Button asChild className="w-full bg-[#163B8C] hover:bg-blue-900 text-white rounded-xl py-2.5">
              <Link href="/dashboard/family">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Nominees & Family
              </Link>
            </Button>
          </div>
        </div>
      )}
    </CardContent>
  );
}

export default function ConfirmNomineeDeletionPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <Card className="rounded-3xl border border-[#DCE3EC] shadow-xl overflow-hidden bg-white">
        <div className="bg-gradient-to-r from-[#091738] via-[#0E2554] to-[#091738] p-6 text-white text-center">
          <ShieldCheck className="mx-auto h-12 w-12 text-blue-300" />
          <h1 className="mt-3 text-xl font-bold">Nominee Deletion Confirmation</h1>
          <p className="mt-1 text-xs text-blue-200">INHERIX Digital Continuity Platform</p>
        </div>
        <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading deletion token...</div>}>
          <ConfirmDeletionContent />
        </Suspense>
      </Card>
    </div>
  );
}
