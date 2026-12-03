"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { getMySubscription, submitPaymentProof, type SubscriptionInfo, type PaymentSubmission } from "@/lib/subscription-api";
import { getCurrentUser } from "@/lib/trigger-api";
import { Crown, AlertCircle, Clock, CheckCircle2, Copy, QrCode, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export default function SubscriptionPage() {
  const [isCustomer, setIsCustomer] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  
  // Payment Form State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [utr, setUtr] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [payerName, setPayerName] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ type: "success" | "error", message: string } | null>(null);

  useEffect(() => {
    getCurrentUser().then(res => {
      setIsCustomer(res.user?.role === "CUSTOMER");
      setIsLoadingAuth(false);
    }).catch(() => setIsLoadingAuth(false));
  }, []);

  const { data: subscription, isLoading: isLoadingSub, mutate } = useSWR<SubscriptionInfo>(
    isCustomer ? "my-subscription" : null,
    getMySubscription
  );

  useEffect(() => {
    if (toastMsg) {
      const timer = setTimeout(() => setToastMsg(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toastMsg]);

  const showToast = (type: "success" | "error", message: string) => setToastMsg({ type, message });

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    showToast("success", `${label} copied to clipboard`);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!utr) {
      showToast("error", "Please enter the UTR / Transaction Reference Number");
      return;
    }
    
    setIsSubmitting(true);
    try {
      await submitPaymentProof({
        utrReference: utr,
        paymentMethod,
        payerName,
        paymentDate,
      });
      showToast("success", "Payment details submitted successfully");
      setIsPaymentModalOpen(false);
      mutate();
      setUtr("");
      setPayerName("");
    } catch (err: any) {
      showToast("error", err.message || "Failed to submit payment details");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingAuth) return <div className="flex justify-center p-8"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-orange-600"></div></div>;
  if (!isCustomer) return <div className="p-8">Only customers can access this page.</div>;
  if (isLoadingSub || !subscription) return <div className="flex justify-center p-8"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-orange-600"></div></div>;

  const { plan, status, trialEndsAt, currentPeriodEndsAt, paymentHistory, trialExtendedBy, trialExtendedDays } = subscription;
  
  const trialEndsDate = new Date(trialEndsAt);
  const now = new Date();
  const trialDaysLeft = Math.max(0, Math.ceil((trialEndsDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  const pendingPayment = paymentHistory?.find(p => p.status === "SUBMITTED" || p.status === "UNDER_REVIEW");
  // Show extension banner if admin extended the trial and trial hasn't expired yet
  const showExtensionBanner = !!trialExtendedBy && (status === "TRIAL" || status === "PENDING_PAYMENT");

  return (
    <div className="container mx-auto max-w-5xl py-8">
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

      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">Subscription & Plan</h1>
        <p className="mt-2 text-gray-500">Manage your Inherix plan and billing details.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">

          {/* Trial Extension Banner — shown when admin has extended the trial */}
          {showExtensionBanner && (
            <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 shadow-sm">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
              <div>
                <p className="text-sm font-semibold text-green-800">
                  Your trial period has been extended by the Inherix team
                  {trialExtendedDays ? ` for 30 days` : ""}.
                </p>
                <p className="mt-0.5 text-sm text-green-700">
                  Your new trial end date is{" "}
                  <strong>{new Date(trialEndsAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</strong>.
                  Continue enjoying uninterrupted access to your vault and features.
                </p>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Trial Plan Card */}
            <Card className={`border-2 shadow-sm flex flex-col justify-between ${status !== "ACTIVE" ? "border-orange-200 bg-gradient-to-br from-orange-50 to-white ring-2 ring-orange-500/20" : "border-slate-200 bg-white"}`}>
              <div>
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className={`flex items-center text-xl font-bold ${status !== "ACTIVE" ? "text-gray-900" : "text-slate-700"}`}>
                        30-Day Free Trial Plan
                      </CardTitle>
                      <CardDescription className="mt-1">
                        30-Day Family Continuity Plan
                      </CardDescription>
                    </div>
                    {status === "TRIAL" && <div className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">{trialDaysLeft} Days Left</div>}
                    {status === "EXPIRED" && <div className="rounded-full bg-red-100 px-3 py-1 text-sm font-semibold text-red-700">Expired</div>}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-100">
                    {status === "EXPIRED" ? (
                      <div className="flex items-start text-red-600">
                        <AlertCircle className="mr-2 h-5 w-5 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">Your trial has expired</p>
                        </div>
                      </div>
                    ) : status === "ACTIVE" ? (
                      <div className="flex items-start text-slate-500">
                        <CheckCircle2 className="mr-2 h-5 w-5 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">Trial Completed</p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start text-blue-700">
                        <Clock className="mr-2 h-5 w-5 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">Expires on {new Date(trialEndsAt).toLocaleDateString()}</p>
                        </div>
                      </div>
                    )}
                  </div>
                  <ul className="mt-6 space-y-3 text-sm text-slate-600 font-medium">
                    <li className="flex items-center gap-3"><CheckCircle2 className="h-5 w-5 text-emerald-500" /> Basic Vault Container Access</li>
                    <li className="flex items-center gap-3"><CheckCircle2 className="h-5 w-5 text-emerald-500" /> Secure Encrypted Storage</li>
                    <li className="flex items-center gap-3 text-slate-400 line-through"><X className="h-5 w-5 text-slate-300" /> Unlimited Family Nominees</li>
                    <li className="flex items-center gap-3 text-slate-400 line-through"><X className="h-5 w-5 text-slate-300" /> Priority Support</li>
                  </ul>
                </CardContent>
              </div>
              <CardFooter className={`${status !== "ACTIVE" ? "bg-orange-50/50 border-orange-100" : "bg-slate-50/50 border-slate-100"} pt-4 border-t mt-auto`}>
                {status !== "ACTIVE" ? (
                  <div className="w-full text-center text-sm font-bold text-orange-700 py-2">
                    Current Active Plan
                  </div>
                ) : (
                  <div className="w-full text-center text-sm font-semibold text-slate-500 py-2">
                    Previous Plan
                  </div>
                )}
              </CardFooter>
            </Card>

            {/* Pro Plan Card */}
            <Card className={`border-2 shadow-sm flex flex-col justify-between ${status === "ACTIVE" ? "border-green-400 bg-gradient-to-br from-green-50 to-white ring-2 ring-green-500/20" : "border-slate-200 bg-white"}`}>
              <div>
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center text-xl font-bold text-gray-900">
                        <Crown className="mr-2 h-6 w-6 text-orange-500" />
                        Premium Annual Plan
                      </CardTitle>
                      <CardDescription className="mt-1">
                        Full access to all Inherix features
                      </CardDescription>
                    </div>
                    {status === "ACTIVE" && <div className="rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-700">Active</div>}
                  </div>
                </CardHeader>
                <CardContent>
                  {status === "ACTIVE" && currentPeriodEndsAt ? (
                    <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-100">
                      <p className="text-sm text-gray-500">Your next billing date is</p>
                      <p className="mt-1 text-lg font-semibold text-gray-900">
                        {new Date(currentPeriodEndsAt).toLocaleDateString()}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-100">
                      <div className="flex items-start text-slate-600">
                        <Crown className="mr-2 h-5 w-5 shrink-0 mt-0.5 text-orange-500" />
                        <div>
                          <p className="font-bold text-gray-900 text-lg">₹5,999 <span className="text-sm font-normal text-slate-500">/ year</span></p>
                          <p className="text-sm mt-0.5 text-slate-500">Upgrade for unlimited access</p>
                        </div>
                      </div>
                    </div>
                  )}
                  <ul className="mt-6 space-y-3 text-sm text-slate-700 font-medium">
                    <li className="flex items-center gap-3"><CheckCircle2 className="h-5 w-5 text-emerald-500" /> Unlimited Vault Containers</li>
                    <li className="flex items-center gap-3"><CheckCircle2 className="h-5 w-5 text-emerald-500" /> Unlimited Family Nominees</li>
                    <li className="flex items-center gap-3"><CheckCircle2 className="h-5 w-5 text-emerald-500" /> Unlimited Secure Storage</li>
                    <li className="flex items-center gap-3"><CheckCircle2 className="h-5 w-5 text-emerald-500" /> Priority Premium Support</li>
                  </ul>
                </CardContent>
              </div>
              
              <CardFooter className={`${status === "ACTIVE" ? "bg-green-50/50 border-green-100" : "bg-slate-50/50 border-slate-100"} pt-4 border-t mt-auto`}>
                {pendingPayment ? (
                  <div className="flex items-start p-3 bg-amber-50 rounded-md border border-amber-200 w-full">
                    <Clock className="h-5 w-5 text-amber-600 mr-2 mt-0.5" />
                    <div>
                      <h4 className="font-semibold text-amber-800 text-sm">Payment Under Review</h4>
                      <p className="text-amber-700 text-xs mt-1">UTR: {pendingPayment.utrReference}</p>
                    </div>
                  </div>
                ) : status !== "ACTIVE" ? (
                  <div className="w-full">
                    <Button onClick={() => setIsPaymentModalOpen(true)} className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold shadow-sm py-6">
                      Upgrade to Premium Now
                    </Button>
                  </div>
                ) : (
                   <div className="w-full text-center text-sm font-bold text-green-700 py-2">
                     Current Active Plan
                   </div>
                )}
              </CardFooter>
            </Card>
          </div>

          {paymentHistory && paymentHistory.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Payment History</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {paymentHistory.map((payment) => (
                    <div key={payment.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                      <div>
                        <p className="font-medium text-gray-900">₹{payment.amountInr.toLocaleString()} - {payment.plan === "PREMIUM_ANNUAL" ? "Premium Annual" : payment.plan}</p>
                        <div className="flex items-center space-x-2 text-sm text-gray-500 mt-1">
                          <span>{new Date(payment.createdAt).toLocaleDateString()}</span>
                          <span>•</span>
                          <span className="font-mono">UTR: {payment.utrReference}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        {payment.status === "APPROVED" && <div className="inline-flex items-center rounded-full bg-green-50 px-2 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20"><CheckCircle2 className="mr-1 h-3 w-3" /> Approved</div>}
                        {(payment.status === "SUBMITTED" || payment.status === "UNDER_REVIEW") && <div className="inline-flex items-center rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20"><Clock className="mr-1 h-3 w-3" /> Pending</div>}
                        {payment.status === "REJECTED" && <div className="inline-flex items-center rounded-full bg-red-50 px-2 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/20"><AlertCircle className="mr-1 h-3 w-3" /> Rejected</div>}
                        {payment.receiptNumber && <p className="mt-1 text-xs font-mono text-gray-500">Receipt: {payment.receiptNumber}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader className="bg-gray-50 pb-4 border-b">
              <CardTitle className="text-lg">Premium Benefits</CardTitle>
              <CardDescription>Everything included in your plan</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <ul className="space-y-4">
                {["Secure Digital Vault for all assets", "Up to 4 Nominees per account", "Automated trigger mechanisms", "Bank-grade encryption (AES-256)", "Legal document safeguarding", "Priority support access"].map((benefit, i) => (
                  <li key={i} className="flex items-start">
                    <CheckCircle2 className="mr-3 h-5 w-5 shrink-0 text-orange-500" />
                    <span className="text-sm text-gray-700">{benefit}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          
          <Card className="bg-slate-900 text-white">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-2 text-orange-400">Need Help?</h3>
              <p className="text-sm text-slate-300 mb-4">Having trouble with your payment or have questions about our plans?</p>
              <Button variant="outline" className="w-full bg-transparent border-slate-700 text-white hover:bg-slate-800">Contact Support</Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Payment Modal */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h2 className="text-xl font-semibold">Complete Your Payment</h2>
                  <p className="text-sm text-gray-500 mt-1">Scan the QR code or use the bank details below to make your payment, then enter the transaction details.</p>
                </div>
                <button onClick={() => setIsPaymentModalOpen(false)} className="text-gray-400 hover:text-gray-500">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="rounded-lg bg-gray-50 p-4 border border-gray-100 flex flex-col md:flex-row gap-4 items-center mb-6">
                <div className="shrink-0 bg-white p-2 rounded-lg border shadow-sm flex flex-col items-center justify-center min-w-[120px]">
                  <img src="/qrcode-payment.png" alt="Payment QR Code" className="w-28 h-28 object-contain" />
                  <a href="/QRCode.pdf" target="_blank" className="text-xs text-orange-600 hover:underline mt-2 font-medium">View / Download PDF</a>
                </div>
                <div className="space-y-2 text-sm flex-1 w-full">
                  <div className="flex justify-between items-center border-b pb-1">
                    <span className="text-gray-500">Amount</span>
                    <span className="font-bold text-gray-900">₹5,999</span>
                  </div>
                  <div className="flex justify-between items-center border-b pb-1">
                    <span className="text-gray-500">Bank</span>
                    <span className="font-medium text-gray-900">ICICI Bank</span>
                  </div>
                  <div className="flex justify-between items-center border-b pb-1">
                    <span className="text-gray-500">A/C No</span>
                    <div className="flex items-center">
                      <span className="font-mono font-medium text-gray-900 mr-2">721805000960</span>
                      <button type="button" onClick={() => handleCopy("721805000960", "Account Number")} className="text-gray-400 hover:text-gray-600"><Copy className="h-3 w-3" /></button>
                    </div>
                  </div>
                  <div className="flex justify-between items-center border-b pb-1">
                    <span className="text-gray-500">IFSC</span>
                    <div className="flex items-center">
                      <span className="font-mono font-medium text-gray-900 mr-2">ICIC0007218</span>
                      <button type="button" onClick={() => handleCopy("ICIC0007218", "IFSC Code")} className="text-gray-400 hover:text-gray-600"><Copy className="h-3 w-3" /></button>
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">Company</span>
                    <span className="font-medium text-gray-900 text-right text-xs">INHERIX DIGITAL CONTINUITY</span>
                  </div>
                </div>
              </div>

              <form onSubmit={handlePaymentSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Payment Method</label>
                    <select 
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    >
                      <option value="UPI">UPI</option>
                      <option value="NEFT">NEFT / RTGS</option>
                      <option value="IMPS">IMPS</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Date of Payment</label>
                    <Input 
                      type="date" 
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      required
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">UTR / Transaction Reference Number <span className="text-red-500">*</span></label>
                  <Input 
                    placeholder="e.g., 312345678901" 
                    value={utr}
                    onChange={(e) => setUtr(e.target.value)}
                    required
                  />
                  <p className="text-xs text-gray-500">The 12-digit reference number from your bank or UPI app.</p>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Name on Bank Account (Optional)</label>
                  <Input 
                    placeholder="e.g., Amit Kumar" 
                    value={payerName}
                    onChange={(e) => setPayerName(e.target.value)}
                  />
                </div>

                <div className="flex gap-3 pt-4 border-t mt-6">
                  <Button type="button" variant="outline" className="w-full" onClick={() => setIsPaymentModalOpen(false)}>Cancel</Button>
                  <Button type="submit" className="w-full" disabled={isSubmitting || !utr}>
                    {isSubmitting ? "Submitting..." : "Submit Details"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
