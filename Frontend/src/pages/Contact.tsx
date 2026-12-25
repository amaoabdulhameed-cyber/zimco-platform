import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, LifeBuoy, Mail, MapPin, Phone } from 'lucide-react';

export default function Contact() {
  return (
    <main className="min-h-screen bg-[#F4F6F5] pt-28 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-10">
        {/* Header */}
        <div className="space-y-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#059669] hover:text-[#047857] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
          <div className="max-w-2xl">
            <h1 className="font-headline text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
              Contact ZIMCO
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[#475569] leading-relaxed">
              Reach our cooperative desk directly for general inquiries, membership guidance, or sign-in assistance.
            </p>
          </div>
        </div>

        {/* Section 1: Direct Cooperative Contact Cards */}
        <section
          aria-label="Direct Cooperative Contact Information"
          className="grid grid-cols-1 md:grid-cols-3 gap-5"
        >
          <div className="bg-white border border-[#E5E9E7] rounded-2xl p-6 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#D1FAE5] text-[#059669] flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-headline text-base font-bold text-[#0F172A]">
                Support Email
              </h2>
              <p className="text-sm font-medium text-[#059669]">support@zimco.coop</p>
              <p className="text-xs text-[#64748B] leading-relaxed">
                For prospective members or account access questions.
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E5E9E7] rounded-2xl p-6 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#D1FAE5] text-[#059669] flex items-center justify-center">
              <Phone className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-headline text-base font-bold text-[#0F172A]">
                Phone &amp; Hours
              </h2>
              <p className="text-sm font-medium text-[#0F172A]">+234 (0) 800 ZIMCO COOP</p>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Monday – Friday, 8:00 AM – 4:00 PM WAT
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E5E9E7] rounded-2xl p-6 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#D1FAE5] text-[#059669] flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-headline text-base font-bold text-[#0F172A]">
                Office Location
              </h2>
              <p className="text-sm font-medium text-[#0F172A]">
                123 Co-operative Way
              </p>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Victoria Island, Lagos, Nigeria
              </p>
            </div>
          </div>
        </section>

        {/* Section 2: Member Support Redirect Card */}
        <section className="space-y-3">
          <div className="bg-white border border-[#E5E9E7] rounded-2xl p-7 sm:p-9 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4 max-w-xl">
              <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] border border-[#D1FAE5] text-[#059669] flex items-center justify-center shrink-0">
                <LifeBuoy className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-headline text-lg sm:text-xl font-bold text-[#0F172A]">
                  Already a ZIMCO Member?
                </h2>
                <p className="text-sm text-[#475569] leading-relaxed">
                  Submit support tickets, track issue status, and view officer replies directly inside your Member Portal for faster, verified assistance.
                </p>
              </div>
            </div>

            <Link
              to="/login"
              className="shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <span>Go to Member Portal</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <p className="text-xs text-[#64748B] text-center sm:text-left px-1">
            Unable to sign in? Reach out to the cooperative desk using the email or phone number above.
          </p>
        </section>
      </div>
    </main>
  );
}
