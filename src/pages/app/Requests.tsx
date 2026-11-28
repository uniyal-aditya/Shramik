import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Inbox, MapPin, Send, Tractor } from 'lucide-react';
import { Badge, Button, Field, Modal, PageHeader, Panel } from '../../components/ui';
import { useApp } from '../../state/AppContext';
import {
  buildQuote,
  isQuotable,
  isServiceable,
  machineServesWork,
  ratingSummary,
  workForCategory,
} from '../../services/marketplace';

/**
 * Vendor inbox for SHRAMIK marketplace requests.
 *
 * The vendor confirms machine availability, assigns one of its own operators
 * (Model A — SHRAMIK never supplies operators) and sends the itemised quote.
 * Every number is computed from this machine's rate card by
 * `buildQuote`, so the farmer and the vendor always see the same arithmetic.
 */
export default function Requests() {
  const { db, chc, backend, saveVendorProfile, sendQuote, pushToast, refreshProviderRequests } =
    useApp();

  // Farmer requests are written by the farmer's device/browser, so the inbox
  // re-reads them when it opens instead of trusting a stale local copy.
  useEffect(() => {
    if (backend === 'supabase') void refreshProviderRequests();
  }, [backend, refreshProviderRequests]);

  const vendor = db.vendors.find((v) => v.chcId === chc?.id);

  const [profile, setProfile] = useState({
    district: vendor?.district || chc?.district || '',
    districts: (vendor?.serviceDistricts ?? (chc?.district ? [chc.district] : [])).join(', '),
    radius: String(vendor?.serviceRadiusKm ?? 25),
    phone: vendor?.phone || chc?.phone || '',
  });
  const [quoteFor, setQuoteFor] = useState<string | null>(null);
  const [draft, setDraft] = useState({ machineryId: '', operatorId: '', note: '' });
  const [error, setError] = useState<string | null>(null);

  const requests = useMemo(
    () =>
      [...db.requests].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 60),
    [db.requests],
  );
  const myMachinery = db.machinery.filter((m) => m.chcId === chc?.id);
  const myOperators = db.operators.filter((o) => o.chcId === chc?.id && o.active);
  const rating = chc ? ratingSummary(db.reviews, chc.id) : null;

  const activeRequest = requests.find((r) => r.id === quoteFor);

  /** Machines that may legally be quoted for this request. */
  const eligibleMachines = useMemo(() => {
    if (!activeRequest || !vendor) return [];
    const work = workForCategory(activeRequest.categoryId);
    return myMachinery.filter(
      (m) =>
        isQuotable(m) &&
        machineServesWork(m, work) &&
        isServiceable(vendor, m, activeRequest.district),
    );
  }, [activeRequest, vendor, myMachinery]);

  const preview =
    activeRequest && vendor && draft.machineryId
      ? (() => {
          const machine = myMachinery.find((m) => m.id === draft.machineryId);
          return machine ? buildQuote(vendor, machine, activeRequest.acres) : null;
        })()
      : null;

  const saveProfile = () => {
    const districts = profile.districts
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean);
    if (!profile.district.trim()) {
      pushToast('Enter the district your machines are based in.', 'error');
      return;
    }
    saveVendorProfile({
      district: profile.district.trim(),
      serviceDistricts: districts.length > 0 ? districts : [profile.district.trim()],
      serviceRadiusKm: Number(profile.radius) > 0 ? Number(profile.radius) : 25,
      phone: profile.phone.trim(),
      verification: vendor?.verification ?? 'pending',
    });
    pushToast('Provider profile saved.', 'success');
  };

  const submitQuote = () => {
    if (!activeRequest) return;
    setError(null);
    const result = sendQuote({
      requestId: activeRequest.id,
      machineryId: draft.machineryId,
      operatorId: draft.operatorId || undefined,
      note: draft.note,
    });
    if (!result.ok) {
      setError(result.error ?? 'Unable to send the quote.');
      return;
    }
    pushToast(`Quote sent for ${activeRequest.id}.`, 'success');
    setQuoteFor(null);
    setDraft({ machineryId: '', operatorId: '', note: '' });
  };

  const quotesFor = (requestId: string) => db.quotes.filter((q) => q.requestId === requestId);
  const machineName = (id: string) => {
    const m = db.machinery.find((x) => x.id === id);
    return m ? `${m.assetId} · ${m.name}` : '—';
  };
  const categoryName = (id: string) => db.categories.find((c) => c.id === id)?.name ?? id;

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow="Marketplace"
        title="Requests inbox"
        description="Farmers who asked for work in your service area. Confirm a machine, assign one of your operators, then send the itemised quote."
        actions={
          rating && rating.total > 0 ? (
            <Badge className="border-line bg-white text-slate">
              {rating.total} Anubhav · {rating.good} अच्छा
            </Badge>
          ) : undefined
        }
      />

      {!vendor && (
        <div className="notice-box">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
          <div>
            <p className="font-semibold text-navy">Provider profile missing</p>
            <p className="text-[13px] text-slate">
              Save the profile below to appear on SHRAMIK. Until then no farmer can be matched to
              your machines.
            </p>
          </div>
        </div>
      )}

      <Panel title="Service area" icon={<MapPin size={17} />}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Base district" htmlFor="vp-district" required>
            <input
              id="vp-district"
              className="input"
              value={profile.district}
              onChange={(e) => setProfile((p) => ({ ...p, district: e.target.value }))}
              placeholder="देहरादून"
            />
          </Field>
          <Field label="Service districts" htmlFor="vp-districts" hint="Comma separated.">
            <input
              id="vp-districts"
              className="input"
              value={profile.districts}
              onChange={(e) => setProfile((p) => ({ ...p, districts: e.target.value }))}
              placeholder="देहरादून, हरिद्वार"
            />
          </Field>
          <Field label="Service radius (km)" htmlFor="vp-radius">
            <input
              id="vp-radius"
              type="number"
              min={1}
              className="input"
              value={profile.radius}
              onChange={(e) => setProfile((p) => ({ ...p, radius: e.target.value }))}
            />
          </Field>
          <Field label="Contact number" htmlFor="vp-phone">
            <input
              id="vp-phone"
              className="input"
              value={profile.phone}
              onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
            />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={saveProfile}>Save provider profile</Button>
          <Badge className="border-line bg-white text-slate">
            Verification: {vendor?.verification ?? 'not set'}
          </Badge>
          <span className="hint">
            Verification is separate from account status and is granted by an admin.
          </span>
        </div>
      </Panel>

      <Panel title="Open requests" icon={<Inbox size={17} />} bodyClassName="p-0">
        {requests.length === 0 ? (
          <p className="p-4 text-[13.5px] text-slate">
            No marketplace requests yet. A farmer request submitted from the SHRAMIK farmer flow
            appears here immediately.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-gov">
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Work</th>
                  <th>Field</th>
                  <th>Location</th>
                  <th>Needed</th>
                  <th>Status</th>
                  <th>Quote</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => {
                  const quotes = quotesFor(request.id);
                  const sent = quotes.find((q) => q.chcId === chc?.id);
                  const open = request.status === 'submitted' || request.status === 'quoted';
                  return (
                    <tr key={request.id}>
                      <td className="whitespace-nowrap font-semibold text-navy">{request.id}</td>
                      <td>
                        {categoryName(request.categoryId)}
                        <span className="block text-[11.5px] text-slate">
                          {request.farmerName || 'किसान'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap tabular-nums">{request.acres} acre</td>
                      <td>
                        {request.village || '—'}
                        <span className="block text-[11.5px] text-slate">{request.district}</span>
                      </td>
                      <td className="whitespace-nowrap tabular-nums">{request.requiredDate}</td>
                      <td>
                        <Badge
                          className={
                            request.status === 'approved'
                              ? 'border-green bg-[#EAF4EC] text-green'
                              : open
                                ? 'border-[#F0D9AE] bg-[#FFF9EC] text-[#8a6a2a]'
                                : 'border-line bg-white text-slate'
                          }
                        >
                          {request.status}
                        </Badge>
                        {sent && (
                          <span className="mt-1 block text-[11.5px] text-slate">
                            your quote ₹{sent.total.toLocaleString('en-IN')} · {sent.status}
                          </span>
                        )}
                      </td>
                      <td>
                        {open ? (
                          <Button
                            size="sm"
                            variant="primary"
                            icon={<Send size={14} />}
                            onClick={() => {
                              setError(null);
                              setDraft({ machineryId: '', operatorId: '', note: '' });
                              setQuoteFor(request.id);
                            }}
                          >
                            Quote
                          </Button>
                        ) : (
                          <span className="text-[12px] text-slate">Closed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        title="Your sent quotes"
        icon={<Tractor size={17} />}
        actions={
          <Link to="/app/machinery" className="link-btn text-[13px]">
            Manage rate cards
          </Link>
        }
        bodyClassName="p-0"
      >
        {db.quotes.filter((q) => q.chcId === chc?.id).length === 0 ? (
          <p className="p-4 text-[13.5px] text-slate">
            No quotes sent yet. A machine needs a rate per acre in its rate card before you can
            quote.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-gov">
              <thead>
                <tr>
                  <th>Quote</th>
                  <th>Request</th>
                  <th>Machine</th>
                  <th>Acres</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {db.quotes
                  .filter((q) => q.chcId === chc?.id)
                  .map((q) => (
                    <tr key={q.id}>
                      <td className="whitespace-nowrap font-semibold text-navy">{q.id}</td>
                      <td className="whitespace-nowrap">{q.requestId}</td>
                      <td>{machineName(q.machineryId)}</td>
                      <td className="tabular-nums">{q.acres}</td>
                      <td className="whitespace-nowrap font-semibold tabular-nums text-navy">
                        ₹{q.total.toLocaleString('en-IN')}
                      </td>
                      <td>
                        <Badge
                          className={
                            q.status === 'approved'
                              ? 'border-green bg-[#EAF4EC] text-green'
                              : q.status === 'declined'
                                ? 'border-line bg-white text-slate'
                                : 'border-[#F0D9AE] bg-[#FFF9EC] text-[#8a6a2a]'
                          }
                        >
                          {q.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={Boolean(activeRequest)}
        title={activeRequest ? `Quote ${activeRequest.id}` : 'Quote'}
        onClose={() => setQuoteFor(null)}
        width="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setQuoteFor(null)}>
              Cancel
            </Button>
            <Button
              onClick={submitQuote}
              icon={<Send size={16} />}
              disabled={!draft.machineryId}
            >
              Send quote
            </Button>
          </>
        }
      >
        {activeRequest && (
          <div className="space-y-3">
            {error && (
              <p
                role="alert"
                className="flex items-start gap-2 border border-[#EBC1C1] bg-[#FDF3F3] px-2.5 py-2 text-[13px] text-[#8f2626]"
              >
                <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {error}
              </p>
            )}
            <div className="meta-grid border border-line bg-[#F7F9FC] p-3">
              <div>
                <p className="meta-label">Work</p>
                <p>{categoryName(activeRequest.categoryId)}</p>
              </div>
              <div>
                <p className="meta-label">Field</p>
                <p>{activeRequest.acres} acre</p>
              </div>
              <div>
                <p className="meta-label">Location</p>
                <p>
                  {activeRequest.village || '—'}, {activeRequest.district}
                </p>
              </div>
              <div>
                <p className="meta-label">Needed</p>
                <p>{activeRequest.requiredDate}</p>
              </div>
              <div>
                <p className="meta-label">Farmer</p>
                <p>{activeRequest.farmerName}</p>
              </div>
              <div>
                <p className="meta-label">Contact</p>
                <p>{activeRequest.mobile}</p>
              </div>
            </div>

            <Field label="Machine" htmlFor="q-machine" required>
              <select
                id="q-machine"
                className="input"
                value={draft.machineryId}
                onChange={(e) => setDraft((d) => ({ ...d, machineryId: e.target.value }))}
              >
                <option value="">Select from your inventory…</option>
                {eligibleMachines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.assetId} · {m.name} · ₹{m.ratePerAcre}/acre
                  </option>
                ))}
              </select>
            </Field>
            {eligibleMachines.length === 0 && (
              <p className="hint">
                No machine of yours is quotable for this work in {activeRequest.district}. Check the
                rate card and service districts on{' '}
                <Link to="/app/machinery" className="underline">
                  machinery
                </Link>
                .
              </p>
            )}

            <Field
              label="Operator"
              htmlFor="q-operator"
              hint="Required unless the machine's rate already includes an operator. SHRAMIK does not supply operators."
            >
              <select
                id="q-operator"
                className="input"
                value={draft.operatorId}
                onChange={(e) => setDraft((d) => ({ ...d, operatorId: e.target.value }))}
              >
                <option value="">Not assigned</option>
                {myOperators.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} · {o.mobile}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Note to farmer (optional)" htmlFor="q-note">
              <textarea
                id="q-note"
                className="input min-h-[70px]"
                value={draft.note}
                onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
              />
            </Field>

            {preview && (
              <div className="border border-line bg-white p-3">
                <p className="text-[12px] font-semibold uppercase tracking-wide text-slate">
                  Quote preview
                </p>
                <ul className="mt-1.5 space-y-1">
                  {preview.lines.map((line) => (
                    <li
                      key={line.kind}
                      className="flex items-baseline justify-between gap-3 text-[13px]"
                    >
                      <span>
                        {line.hi}
                        <span className="ml-2 text-[11.5px] text-slate">{line.detail}</span>
                      </span>
                      <span className="tabular-nums">
                        {line.amount === 0 ? 'included' : `₹${line.amount.toLocaleString('en-IN')}`}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex items-baseline justify-between border-t border-line pt-2 text-[14px] font-bold text-navy">
                  <span>Total</span>
                  <span className="tabular-nums">₹{preview.total.toLocaleString('en-IN')}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
