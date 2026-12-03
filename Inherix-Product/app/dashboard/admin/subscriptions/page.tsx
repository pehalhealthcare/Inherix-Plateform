"use client";

import { useState, useEffect } from "react";
import useSWR from "swr";
import { getAllSubscriptions, approvePayment, rejectPayment, runTrialExpiryJob, extendTrial, type AdminSubscriptionInfo, type PaymentSubmission } from "@/lib/subscription-api";
import { getCurrentUser } from "@/lib/trigger-api";
import { Crown, Search, CheckCircle2, AlertCircle, Clock, RefreshCw, CreditCard, Ban, Check, X, CalendarPlus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminSubscriptionsPage() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  useEffect(() => {
    getCurrentUser().then(res => {
      setIsAdmin(res.user?.role === "SUPER_ADMIN" || res.user?.role === "ADMIN");
      setIsLoadingAuth(false);
    }).catch(() => setIsLoadingAuth(false));
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  
  // Modal states
  const [selectedSub, setSelectedSub] = useState<AdminSubscriptionInfo | null>(null);
  const [reviewSubmission, setReviewSubmission] = useState<PaymentSubmission | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [isApproving, setIsApproving] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isJobRunning, setIsJobRunning] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ type: "success" | "error", message: string } | null>(null);

  // Extend Trial dialog state
  const [isExtendDialogOpen, setIsExtendDialogOpen] = useState(false);
  const [extendDays, setExtendDays] = useState(30);
  const [isExtending, setIsExtending] = useState(false);

  const { data: subscriptions = [], isLoading, mutate, isValidating } = useSWR<AdminSubscriptionInfo[]>(
    isAdmin ? "admin-subscriptions" : null,
    getAllSubscriptions
  );

  const showToast = (type: "success" | "error", message: string) => {
    setToastMsg({ type, message });
    setTimeout(() => setToastMsg(null), 4000);
  };

  const handleReviewAction = async (action: 'approve' | 'reject') => {
    if (!reviewSubmission) return;
    
    if (action === 'reject' && !adminNotes.trim()) {
      showToast("error", "Please provide a reason for rejection");
      return;
    }

    setIsSubmitting(true);
    try {
      if (action === 'approve') {
        await approvePayment(reviewSubmission.id, adminNotes);
        showToast("success", "Payment approved successfully!");
      } else {
        await rejectPayment(reviewSubmission.id, adminNotes);
        showToast("success", "Payment rejected.");
      }
      setReviewSubmission(null);
      setSelectedSub(null);
      setAdminNotes("");
      mutate();
    } catch (err: any) {
      showToast("error", err.message || `Failed to ${action} payment`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRunJob = async () => {
    setIsJobRunning(true);
    try {
      const data = await runTrialExpiryJob();
      showToast("success", data.message);
      mutate();
    } catch (err: any) {
      showToast("error", err.message || "Failed to run job");
    } finally {
      setIsJobRunning(false);
    }
  };

  const handleExtendTrial = async () => {
    if (!selectedSub) return;
    setIsExtending(true);
    try {
      await extendTrial(selectedSub.id, extendDays);
      showToast("success", `Trial extended by ${extendDays} days. Email sent to customer.`);
      setIsExtendDialogOpen(false);
      setExtendDays(30);
      mutate();
    } catch (err: any) {
      showToast("error", err.message || "Failed to extend trial");
    } finally {
      setIsExtending(false);
    }
  };

  if (isLoadingAuth) return <div className="flex justify-center p-8"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-orange-600"></div></div>;

  if (!isAdmin) {
    return <div className="p-8 text-center text-gray-500">You do not have permission to view this page.</div>;
  }

  const filteredSubs = subscriptions.filter(sub => 
    sub.userFullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    sub.userEmail.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getStatusBadge = (status: string, trialDaysLeft?: number) => {
    switch(status) {
      case "ACTIVE": return <span className="inline-flex items-center rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20"><CheckCircle2 className="mr-1 h-3 w-3" /> Active</span>;
      case "TRIAL": return <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-600/20"><Clock className="mr-1 h-3 w-3" /> Trial ({trialDaysLeft} days left)</span>;
      case "EXPIRED": return <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/20"><AlertCircle className="mr-1 h-3 w-3" /> Expired</span>;
      case "PENDING_PAYMENT": return <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20"><CreditCard className="mr-1 h-3 w-3" /> Pending Review</span>;
      default: return <span className="inline-flex items-center rounded-full bg-gray-50 px-2.5 py-0.5 text-xs font-medium text-gray-700 ring-1 ring-inset ring-gray-600/20">{status}</span>;
    }
  };

  return (
    <div className="flex h-full flex-col p-6 space-y-6">
      {/* Toast */}
      {toastMsg && (
        <div className={`fixed top-4 right-4 z-50 rounded-md p-4 shadow-lg ${toastMsg.type === "error" ? "bg-red-50 text-red-800 border border-red-200" : "bg-green-50 text-green-800 border border-green-200"}`}>
          <div className="flex items-center">
            {toastMsg.type === "error" ? <AlertCircle className="mr-2 h-5 w-5" /> : <CheckCircle2 className="mr-2 h-5 w-5" />}
            <span className="text-sm font-medium">{toastMsg.message}</span>
            <button onClick={() => setToastMsg(null)} className="ml-4"><X className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      <div className="flex flex-col space-y-4 md:flex-row md:items-center md:justify-between md:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Subscriptions</h1>
          <p className="text-sm text-gray-500">Manage customer subscriptions, trials, and payment approvals.</p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" onClick={handleRunJob} disabled={isJobRunning}>
            <Clock className="mr-2 h-4 w-4" />
            {isJobRunning ? "Running..." : "Run Trial Expiry Check"}
          </Button>
          <Button variant="outline" size="icon" onClick={() => mutate()} disabled={isValidating} title="Refresh list">
            <RefreshCw className={`h-4 w-4 ${isValidating ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Customer Subscriptions</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
              <Input
                type="search"
                placeholder="Search by name or email..."
                className="pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="border-b bg-gray-50/50 p-4">
            <div className="grid grid-cols-4 gap-4 text-center divide-x">
              <div>
                <p className="text-sm text-gray-500">Total Active</p>
                <p className="text-2xl font-bold text-gray-900">{subscriptions.filter(s => s.status === 'ACTIVE').length}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">In Trial</p>
                <p className="text-2xl font-bold text-blue-600">{subscriptions.filter(s => s.status === 'TRIAL').length}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Pending Approval</p>
                <p className="text-2xl font-bold text-amber-600">{subscriptions.filter(s => s.status === 'PENDING_PAYMENT').length}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Expired</p>
                <p className="text-2xl font-bold text-red-600">{subscriptions.filter(s => s.status === 'EXPIRED').length}</p>
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="flex h-32 items-center justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-b-2 border-orange-600"></div>
            </div>
          ) : filteredSubs.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center text-gray-500">
              <Crown className="mb-2 h-8 w-8 text-gray-300" />
              <p>No subscriptions found.</p>
            </div>
          ) : (
            <div className="w-full overflow-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
                  <tr>
                    <th className="px-6 py-3">Customer</th>
                    <th className="px-6 py-3">Plan</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Trial / Period Ends</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSubs.map((sub) => {
                    const trialEndsDate = new Date(sub.trialEndsAt);
                    const now = new Date();
                    const trialDaysLeft = Math.max(0, Math.ceil((trialEndsDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
                    
                    return (
                      <tr key={sub.id} className="bg-white border-b hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="font-medium text-gray-900">{sub.userFullName}</div>
                          <div className="text-xs text-gray-500">{sub.userEmail}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center">
                            {sub.plan === "PREMIUM_ANNUAL" ? (
                              <><Crown className="mr-1.5 h-3.5 w-3.5 text-orange-500" /> Premium Annual</>
                            ) : (
                              <span className="text-gray-600">Free Trial</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">{getStatusBadge(sub.status, trialDaysLeft)}</td>
                        <td className="px-6 py-4">
                          {sub.status === "ACTIVE" && sub.currentPeriodEndsAt 
                            ? new Date(sub.currentPeriodEndsAt).toLocaleDateString() 
                            : new Date(sub.trialEndsAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Button variant="outline" size="sm" onClick={() => setSelectedSub(sub)}>
                            View Details
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subscription Detail Dialog Custom Modal */}
      {selectedSub && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="p-6 border-b flex justify-between items-start">
              <div>
                <h2 className="text-xl font-semibold">Subscription Details</h2>
                <p className="text-sm text-gray-500 mt-1">Customer: {selectedSub.userFullName} ({selectedSub.userEmail})</p>
              </div>
              <button onClick={() => setSelectedSub(null)} className="text-gray-400 hover:text-gray-500"><X className="h-5 w-5" /></button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <div className="grid gap-4 md:grid-cols-2 mb-6">
                <Card>
                  <CardHeader className="py-3"><CardTitle className="text-sm text-gray-500">Current Plan</CardTitle></CardHeader>
                  <CardContent>
                    <p className="text-lg font-bold">{selectedSub.plan === "PREMIUM_ANNUAL" ? "Premium Annual" : "Free Trial"}</p>
                    <div className="mt-2">{getStatusBadge(selectedSub.status)}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="py-3"><CardTitle className="text-sm text-gray-500">Timeline</CardTitle></CardHeader>
                  <CardContent className="space-y-1 text-sm">
                    <div className="flex justify-between"><span className="text-gray-500">Trial Started:</span><span className="font-medium">{new Date(selectedSub.trialStartsAt).toLocaleDateString()}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Trial Ends:</span><span className={`font-medium ${selectedSub.trialExtendedBy ? "text-green-700" : ""}`}>{new Date(selectedSub.trialEndsAt).toLocaleDateString()}</span></div>
                    {selectedSub.trialExtendedBy && (
                      <div className="flex items-center gap-1 text-xs text-green-700 bg-green-50 border border-green-200 rounded px-2 py-1 mt-1">
                        <CalendarPlus className="h-3 w-3" />
                        Extended by admin (+{selectedSub.trialExtendedDays ?? "?"} days)
                      </div>
                    )}
                    {selectedSub.currentPeriodEndsAt && <div className="flex justify-between pt-2 mt-2 border-t"><span className="text-gray-500">Period Ends:</span><span className="font-bold text-gray-900">{new Date(selectedSub.currentPeriodEndsAt).toLocaleDateString()}</span></div>}
                  </CardContent>
                </Card>
              </div>

              {selectedSub.paymentHistory && selectedSub.paymentHistory.length > 0 && (
                <div>
                  <h3 className="mb-3 text-sm font-semibold text-gray-900 border-b pb-2">Payment Submissions</h3>
                  <div className="space-y-3">
                    {selectedSub.paymentHistory.map((payment) => (
                      <div key={payment.id} className="rounded-lg border p-4 bg-gray-50/50">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <span className="font-semibold text-gray-900">₹{payment.amountInr.toLocaleString()}</span>
                            <span className="text-xs text-gray-500 ml-2">via {payment.paymentMethod || "UPI"}</span>
                          </div>
                          <div>
                            {payment.status === "SUBMITTED" || payment.status === "UNDER_REVIEW" ? (
                              <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">Pending Review</span>
                            ) : payment.status === "APPROVED" ? (
                              <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20">Approved</span>
                            ) : (
                              <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/20">Rejected</span>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs mb-3">
                          <div className="text-gray-500">UTR: <span className="font-mono text-gray-900">{payment.utrReference}</span></div>
                          <div className="text-gray-500">Date: <span className="text-gray-900">{payment.paymentDate ? new Date(payment.paymentDate).toLocaleDateString() : "N/A"}</span></div>
                          <div className="text-gray-500">Name: <span className="text-gray-900">{payment.payerName || "N/A"}</span></div>
                          {payment.receiptNumber && <div className="text-gray-500">Receipt: <span className="font-mono text-gray-900">{payment.receiptNumber}</span></div>}
                        </div>
                        
                        {(payment.status === "SUBMITTED" || payment.status === "UNDER_REVIEW") && (
                          <div className="flex justify-end space-x-2 pt-3 border-t mt-3">
                            <Button size="sm" variant="outline" className="text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => { setIsApproving(false); setReviewSubmission(payment); setAdminNotes(""); }}>
                              <Ban className="mr-1 h-3 w-3" /> Reject
                            </Button>
                            <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" onClick={() => { setIsApproving(true); setReviewSubmission(payment); setAdminNotes(""); }}>
                              <Check className="mr-1 h-3 w-3" /> Approve Payment
                            </Button>
                          </div>
                        )}
                        {payment.adminNotes && (
                          <div className="mt-2 text-xs bg-gray-100 p-2 rounded text-gray-700">
                            <strong>Admin Note:</strong> {payment.adminNotes}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Detail modal footer with Extend Trial button */}
            <div className="p-4 border-t bg-gray-50 flex justify-between items-center rounded-b-lg">
              <div>
                {(selectedSub.status === "TRIAL" || selectedSub.status === "EXPIRED" || selectedSub.status === "PENDING_PAYMENT") && (
                  <Button
                    variant="outline"
                    className="border-green-300 text-green-700 hover:bg-green-50"
                    onClick={() => setIsExtendDialogOpen(true)}
                  >
                    <CalendarPlus className="mr-2 h-4 w-4" />
                    Extend Trial
                  </Button>
                )}
              </div>
              <Button variant="outline" onClick={() => setSelectedSub(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}

      {/* Extend Trial Dialog */}
      {isExtendDialogOpen && selectedSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-sm">
            <div className="p-6 border-b flex justify-between items-start">
              <h2 className="text-lg font-semibold">Extend Trial Period</h2>
              <button onClick={() => setIsExtendDialogOpen(false)} className="text-gray-400 hover:text-gray-500"><X className="h-5 w-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-gray-600">
                Extending trial for <strong>{selectedSub.userFullName}</strong>.<br />
                The customer will receive a notification email immediately.
                On their account, the extension will show as "30 days".
              </p>
              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-700">Days to extend (admin value)</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={extendDays}
                  onChange={(e) => setExtendDays(Number(e.target.value))}
                  className="flex h-10 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                />
                <p className="text-xs text-gray-400">Current trial ends: {new Date(selectedSub.trialEndsAt).toLocaleDateString()}</p>
                <p className="text-xs text-gray-400">New trial will end approx: {new Date(new Date(selectedSub.trialEndsAt) > new Date() ? new Date(selectedSub.trialEndsAt).getTime() + extendDays * 86400000 : Date.now() + extendDays * 86400000).toLocaleDateString()}</p>
              </div>
            </div>
            <div className="p-4 border-t bg-gray-50 flex justify-end gap-3 rounded-b-lg">
              <Button variant="outline" onClick={() => setIsExtendDialogOpen(false)} disabled={isExtending}>Cancel</Button>
              <Button
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={handleExtendTrial}
                disabled={isExtending || extendDays < 1}
              >
                {isExtending ? "Extending..." : `Extend by ${extendDays} days`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Approve/Reject Confirmation Modal */}
      {reviewSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="p-6 border-b flex justify-between items-start">
              <h2 className="text-lg font-semibold">{isApproving ? "Approve Payment" : "Reject Payment"}</h2>
              <button onClick={() => setReviewSubmission(null)} className="text-gray-400 hover:text-gray-500"><X className="h-5 w-5" /></button>
            </div>
            <div className="p-6">
              <p className="text-sm text-gray-500 mb-4">
                {isApproving ? "This will activate the Premium Annual plan for this customer." : "Please provide a reason for rejecting this payment submission. This will be emailed to the customer."}
              </p>
              
              <div className="rounded bg-gray-50 p-3 text-sm mb-4 border">
                <p><strong>UTR Reference:</strong> <span className="font-mono">{reviewSubmission.utrReference}</span></p>
                <p><strong>Amount:</strong> ₹{reviewSubmission.amountInr}</p>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium">Admin Notes {isApproving ? "(Optional)" : "(Required for rejection)"}</label>
                <textarea 
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder={isApproving ? "Internal record..." : "e.g., UTR number invalid..."}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                />
              </div>
            </div>
            <div className="p-4 border-t bg-gray-50 flex justify-end gap-3 rounded-b-lg">
              <Button variant="outline" onClick={() => setReviewSubmission(null)} disabled={isSubmitting}>Cancel</Button>
              <Button 
                className={isApproving ? "bg-green-600 hover:bg-green-700 text-white" : "bg-red-600 hover:bg-red-700 text-white"}
                onClick={() => handleReviewAction(isApproving ? 'approve' : 'reject')}
                disabled={isSubmitting || (!isApproving && !adminNotes.trim())}
              >
                {isSubmitting ? "Processing..." : isApproving ? "Confirm Approval" : "Confirm Rejection"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
