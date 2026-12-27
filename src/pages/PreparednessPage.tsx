import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  PREPAREDNESS_CHECKLIST_ITEMS,
  PREPAREDNESS_TOPICS,
  VERIFIED_EMERGENCY_CONTACTS,
} from '../data/preparednessData';
import { downloadPreparednessGuidePdf } from '../lib/pdfGenerator';
import emergencyKitPhotoImg from '../assets/images/webp/emergency_kit_photo.webp';
import type { PersonalEmergencyContact, PreparednessTopicId, UserProfile } from '../types';

interface PreparednessPageProps {
  user: UserProfile | null;
  initialTopic?: PreparednessTopicId | null;
  contacts: PersonalEmergencyContact[];
  onAddContact: (contact: Omit<PersonalEmergencyContact, 'id'>) => Promise<void>;
  onDeleteContact: (id: string) => Promise<void>;
}

const CHECKLIST_STORAGE_KEY = 'hydrointel-checklist-completed-v1';
const LEGACY_CHECKLIST_STORAGE_KEY = 'floodwatch-checklist-completed-v1';

export const PreparednessPage: React.FC<PreparednessPageProps> = ({
  user,
  initialTopic,
  contacts,
  onAddContact,
  onDeleteContact,
}) => {
  const [selectedTopicId, setSelectedTopicId] = useState<PreparednessTopicId>(
    initialTopic || 'before'
  );
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const saved =
        localStorage.getItem(CHECKLIST_STORAGE_KEY) ??
        localStorage.getItem(LEGACY_CHECKLIST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === 'string');
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  // Personal emergency contact form
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('Family');
  const [phone, setPhone] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);
  const [savingContact, setSavingContact] = useState(false);

  useEffect(() => {
    if (initialTopic) setSelectedTopicId(initialTopic);
  }, [initialTopic]);

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(completedIds));
    } catch {
      // ignore storage errors
    }
  }, [completedIds]);

  const activeTopic = useMemo(
    () => PREPAREDNESS_TOPICS.find((t) => t.id === selectedTopicId) || PREPAREDNESS_TOPICS[0],
    [selectedTopicId]
  );

  const toggleItem = (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resetChecklist = () => {
    setCompletedIds([]);
  };

  const completedCount = completedIds.filter((id) =>
    PREPAREDNESS_CHECKLIST_ITEMS.some((i) => i.id === id)
  ).length;
  const totalCount = PREPAREDNESS_CHECKLIST_ITEMS.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const groupedChecklist = useMemo(() => {
    const groups: Record<string, typeof PREPAREDNESS_CHECKLIST_ITEMS> = {
      Supplies: [],
      'Documents & Comms': [],
      'Home & Evacuation': [],
    };
    for (const item of PREPAREDNESS_CHECKLIST_ITEMS) {
      groups[item.category].push(item);
    }
    return groups;
  }, []);

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    if (name.trim().length < 2) {
      setFormErr('Please enter a contact name.');
      return;
    }
    if (phone.trim().length < 5) {
      setFormErr('Please enter a valid phone number.');
      return;
    }
    setSavingContact(true);
    try {
      await onAddContact({ name: name.trim(), relation: relation.trim() || 'Family', phone: phone.trim() });
      setName('');
      setPhone('');
      setRelation('Family');
    } catch (err: unknown) {
      setFormErr(err instanceof Error ? err.message : 'Could not save contact.');
    } finally {
      setSavingContact(false);
    }
  };

  const handleDownloadGuide = () => {
    downloadPreparednessGuidePdf({
      checklist: PREPAREDNESS_CHECKLIST_ITEMS,
      completedIds,
      verifiedContacts: VERIFIED_EMERGENCY_CONTACTS.map((c) => ({
        service: c.service,
        number: c.secondary ? `${c.number} (${c.secondary})` : c.number,
        coverage: c.coverage,
      })),
      personalContacts: contacts.map((c) => ({
        name: c.name,
        relation: c.relation,
        phone: c.phone,
      })),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header + Download Guide PDF */}
      <div className="rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0DAD83] dark:text-[#16C79A]" />
            <span>Emergency Preparedness Center</span>
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-[#94A3B8]">
            Actionable safety guides, interactive readiness checklist, verified official helplines, and printable PDF export.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadGuide}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0DAD83] dark:bg-[#16C79A] text-white dark:text-[#04241C] text-xs font-semibold hover:opacity-90 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>Download Guide (PDF)</span>
        </button>
      </div>

      {/* Interactive Flood Preparedness Checklist */}
      <div className="rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold">Household Preparedness Checklist</h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Track essential readiness items · Progress saves automatically in your browser
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-sm font-bold text-[#0DAD83] dark:text-[#16C79A] tabular-nums">
              {completedCount}/{totalCount} ({progressPct}%)
            </span>
            <button
              type="button"
              onClick={resetChecklist}
              disabled={completedCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-medium hover:border-[#28A7E8] disabled:opacity-45 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#0B1525] overflow-hidden">
          <div
            className="h-full bg-[#0DAD83] dark:bg-[#16C79A] transition-all duration-300 rounded-full"
            style={{ width: `${progressPct}%` }}
            role="progressbar"
            aria-label="Checklist completion progress"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {Object.entries(groupedChecklist).map(([category, items]) => (
            <div key={category} className="space-y-2.5">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100 pb-1.5 border-b border-slate-100 dark:border-white/10">
                {category}
              </p>
              {items.map((item) => {
                const checked = completedIds.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#0DAD83]/10 border-[#0DAD83]/35 text-slate-800 dark:text-slate-100'
                        : 'bg-slate-50 dark:bg-[#0B1525] border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-[#28A7E8]/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(item.id)}
                      className="mt-0.5 accent-[#0DAD83] w-4 h-4 shrink-0"
                    />
                    <span className={checked ? 'line-through opacity-80 leading-relaxed' : 'leading-relaxed'}>
                      {item.label}
                    </span>
                  </label>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Detailed Preparedness Topic Switcher */}
      <div className="rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 space-y-5">
        <div className="flex flex-wrap gap-2">
          {PREPAREDNESS_TOPICS.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => setSelectedTopicId(topic.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedTopicId === topic.id
                  ? 'bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F]'
                  : 'bg-slate-100 dark:bg-[#0B1525] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10'
              }`}
            >
              {topic.title}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={selectedTopicId === 'emergency-kit' ? 'lg:col-span-7 space-y-4' : 'lg:col-span-12 space-y-4'}>
            <div>
              <p className="text-xs font-medium text-[#0A8A68] dark:text-[#16C79A]">
                {activeTopic.phaseLabel}
              </p>
              <h3 className="font-display text-xl font-bold mt-0.5">{activeTopic.title}</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">{activeTopic.shortDesc}</p>
            </div>
            <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
              {activeTopic.steps.map((step) => (
                <li key={step} className="flex items-start gap-2.5 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-[#0DAD83] dark:text-[#16C79A] shrink-0 mt-1" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
            <div className="rounded-lg p-3.5 bg-slate-50 dark:bg-[#0B1525] text-xs text-slate-600 dark:text-slate-300">
              <strong className="text-slate-900 dark:text-white">Key Reminder: </strong>
              {activeTopic.keyReminder}
            </div>
          </div>

          {selectedTopicId === 'emergency-kit' && (
            <div className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/10">
                <img
                  src={emergencyKitPhotoImg}
                  alt="Organized flood emergency kit containing first aid case, bottled water, blanket, flashlight, power bank, and sealed document pouch"
                  loading="lazy"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
              <p className="mt-2 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                Illustrative go-bag layout: keep documents sealed and water supply topped up before monsoon season.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Emergency Contacts: Verified Official + Personal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#0284C7] dark:text-[#28A7E8]" />
                Verified Official Emergency Contacts
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                Public helplines verified against official government websites (PDMA KP &amp; NDMA Pakistan).
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-white/10">
            {VERIFIED_EMERGENCY_CONTACTS.map((c) => (
              <div key={c.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{c.service}</p>
                  <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">{c.coverage}</p>
                  <a
                    href={c.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 mt-1 text-[11px] text-[#0284C7] dark:text-[#28A7E8] hover:underline"
                  >
                    Source: {c.sourceLabel} <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="sm:text-right shrink-0">
                  <p className="font-mono text-base font-bold text-[#0A8A68] dark:text-[#16C79A] tabular-nums">
                    {c.number}
                  </p>
                  {c.secondary && (
                    <p className="font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">{c.secondary}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0DAD83] dark:text-[#16C79A]" />
              Personal Emergency Contacts
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
              {user
                ? 'Saved to your HYDROINTEL account for inclusion in PDF guides.'
                : 'Stored locally in your browser during guest mode. Sign in to sync with your account.'}
            </p>
          </div>

          <form onSubmit={handleSaveContact} className="space-y-3">
            <div>
              <label htmlFor="contact-name" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                Full Name
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contact full name"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="contact-relation" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Relation
                </label>
                <input
                  id="contact-relation"
                  type="text"
                  value={relation}
                  onChange={(e) => setRelation(e.target.value)}
                  placeholder="e.g., Brother"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
                />
              </div>
              <div>
                <label htmlFor="contact-phone" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Phone Number
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="03XX-XXXXXXX"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
                />
              </div>
            </div>
            {formErr && <p className="text-xs text-red-600 dark:text-red-400">{formErr}</p>}
            <button
              type="submit"
              disabled={savingContact}
              className="w-full py-2 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save Personal Contact</span>
            </button>
          </form>

          {contacts.length === 0 ? (
            <div className="rounded-lg bg-slate-50 dark:bg-[#0B1525] p-5 text-center space-y-1">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">No personal contacts saved yet</p>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                Add family or neighbor numbers above to include them in your downloadable Preparedness Guide PDF.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/10 pt-2">
              {contacts.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{c.name}</p>
                    <p className="text-slate-500 dark:text-[#94A3B8]">
                      {c.relation} · <span className="font-mono">{c.phone}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteContact(c.id)}
                    aria-label={`Remove ${c.name}`}
                    className="p-1.5 rounded text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
