'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bookmark,
  Briefcase,
  Building2,
  ChevronRight,
  Flag,
  Globe2,
  Hash,
  House,
  Loader2,
  Map as MapIcon,
  MapPin,
  MapPinned,
  Phone,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { MapPicker } from './MapPicker';
import { PlaceSelect } from './PlaceSelect';
import {
  ADDRESS_TYPES,
  ApiError,
  INDIAN_STATES,
  cityOptions,
  stateOfCity,
  toLocalPhone,
  validateAddressForm,
  type AddressFormErrors,
  type AddressFormValues,
  type AddressInput,
} from '@youmart/shared-client';
import { useSession } from '@/lib/session';

interface AddressFormProps {
  initial: AddressFormValues;
  /** Shown as the form's heading; leave empty when the page already shows one. */
  title: string;
  /** Saves through address-service; a rejection is shown above the form. */
  onSave: (input: AddressInput) => Promise<void>;
  onCancel: () => void;
  /** Open the map straight away ("Select on map" / "Detect my location", as in the app). */
  startOnMap?: boolean;
}

type TextKey = 'fullName' | 'phone' | 'line1' | 'line2' | 'landmark' | 'pincode';

const TYPE_ICON: Record<string, LucideIcon> = { HOME: House, WORK: Briefcase, OTHER: MapPin };

const INPUT =
  'h-[42px] w-full rounded-[12px] border bg-white pl-[38px] pr-[12px] font-ui text-[14.5px] lg:h-[50px] lg:rounded-[14px] lg:pl-[42px] lg:pr-[14px] lg:text-[15px] text-ink-input transition-[border-color,box-shadow] placeholder:text-ink-placeholder focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20';

function Section({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <section className="rounded-[16px] border border-brand-popup-border bg-white p-[12px] font-ui shadow-rail-card lg:rounded-[24px] lg:p-[20px]">
      <h3 className="mb-[8px] flex items-center gap-[8px] text-[14px] font-bold text-heading lg:mb-[14px] lg:gap-[10px] lg:text-[15.5px]">
        <span className="flex size-[24px] items-center justify-center rounded-[8px] bg-brand-popup-bg text-brand lg:size-[32px] lg:rounded-[10px]">
          <Icon aria-hidden="true" className="size-[15px] lg:size-[17px]" />
        </span>
        {title}
      </h3>
      <div className="grid gap-[10px] lg:gap-[14px]">{children}</div>
    </section>
  );
}

// The app's address screen (apps/mobile/src/app/addresses/form.tsx): a map tip (or the pinned
// spot), then Contact details, Address and "Save address as" cards with icon inputs, type chips
// and a default switch. Fields map 1:1 onto the address-service body (POST/PATCH /api/addresses);
// like the app, "House / Flat" is line2 and "Street, Area" is line1.
export function AddressForm({ initial, title, onSave, onCancel, startOnMap = false }: AddressFormProps) {
  const id = useId();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<AddressFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(startOnMap);
  const [pinned, setPinned] = useState(false);
  const session = useSession();
  const signedInPhone = session.status === 'authenticated' ? session.user.phone : null;
  const signedInName = session.status === 'authenticated' ? session.user.name : null;

  // Like the app: a new address starts with the signed-in mobile number (and name) filled in.
  useEffect(() => {
    if (!signedInPhone && !signedInName) return;
    setValues((current) => ({
      ...current,
      phone: current.phone.trim() ? current.phone : signedInPhone ? toLocalPhone(signedInPhone) : '',
      fullName: current.fullName.trim() ? current.fullName : (signedInName ?? ''),
    }));
  }, [signedInPhone, signedInName]);

  const set = <K extends keyof AddressFormValues>(key: K, value: AddressFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const result = validateAddressForm(values);
    setErrors(result.errors);
    setFailure(null);
    if (!result.input) return;
    setSaving(true);
    try {
      await onSave(result.input);
    } catch (error) {
      setFailure(
        error instanceof ApiError && error.status === 400
          ? error.message
          : 'We could not save this address. Please try again.',
      );
      setSaving(false);
    }
  };

  const describedBy = (key: keyof AddressFormValues) => (errors[key] ? `${id}-${key}-error` : undefined);
  const error = (key: keyof AddressFormValues) =>
    errors[key] ? (
      <span id={`${id}-${key}-error`} className="mt-[5px] flex items-center gap-[5px] text-[12.5px] font-semibold text-woo-error">
        <AlertCircle aria-hidden="true" className="size-[13px]" /> {errors[key]}
      </span>
    ) : null;

  const field = (
    key: TextKey,
    label: string,
    Icon: LucideIcon,
    options: { optional?: boolean; placeholder?: string; autoComplete?: string; inputMode?: 'numeric' | 'tel'; type?: string; maxLength?: number } = {},
  ) => (
    <div>
      <label htmlFor={`${id}-${key}`} className="mb-[3px] block truncate text-[12px] font-semibold text-ink-muted lg:mb-[6px] lg:text-[13px]">
        {label}
        {options.optional ? <span className="font-normal"> (optional)</span> : null}
      </label>
      <div className="relative">
        <Icon aria-hidden="true" className={`pointer-events-none absolute left-[12px] top-1/2 size-[17px] -translate-y-1/2 lg:left-[14px] lg:size-[18px] ${errors[key] ? 'text-woo-error' : 'text-brand'}`} />
        <input
          id={`${id}-${key}`}
          type={options.type ?? 'text'}
          value={values[key]}
          onChange={(event) => set(key, event.target.value)}
          placeholder={options.placeholder}
          autoComplete={options.autoComplete}
          inputMode={options.inputMode}
          maxLength={options.maxLength}
          aria-invalid={Boolean(errors[key])}
          aria-describedby={describedBy(key)}
          className={`${INPUT} ${errors[key] ? 'border-woo-error' : 'border-brand-popup-border'}`}
        />
      </div>
      {error(key)}
    </div>
  );

  const errorCount = Object.keys(errors).length;
  const placeLine = [values.city, values.state, values.pincode].filter(Boolean).join(', ');

  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      {...(title ? { 'aria-labelledby': `${id}-title` } : { 'aria-label': 'Address' })}
      className="font-ui"
    >
      {title ? (
        <h2 id={`${id}-title`} className="mb-[10px] text-[18px] font-bold leading-[24px] text-heading lg:mb-[14px] lg:text-[20px] lg:leading-[26px]">
          {title}
        </h2>
      ) : null}

      <MapPicker
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        onPick={(place) => {
          setValues((current) => ({
            ...current,
            ...(place.line1 ? { line1: place.line1 } : {}),
            ...(place.landmark ? { landmark: place.landmark } : {}),
            ...(place.city ? { city: place.city } : {}),
            ...(place.state ? { state: place.state } : {}),
            ...(place.pincode ? { pincode: place.pincode } : {}),
          }));
          setPinned(true);
          setMapOpen(false);
        }}
      />

      {failure || errorCount > 0 ? (
        <div role="alert" className="mb-[14px] flex items-start gap-[10px] rounded-[16px] border border-[#f5c2c2] bg-[#fdf0f0] px-[14px] py-[11px] text-[14px] text-[#991b1b]">
          <AlertCircle aria-hidden="true" className="mt-[2px] size-[16px] shrink-0" />
          <span>
            {failure ??
              `Please correct ${errorCount === 1 ? 'the highlighted field' : `the ${errorCount} highlighted fields`}.`}
          </span>
        </div>
      ) : null}

      <div className="grid gap-[10px] lg:grid-cols-2 lg:items-start lg:gap-[18px]">
        {/* Phone: Contact → Address → Save as. Desktop: two columns. */}
        <div className="contents lg:grid lg:gap-[18px]">
          {pinned ? (
            <div className="flex items-center gap-[12px] rounded-[16px] bg-[linear-gradient(135deg,#0142aa,#3b82f6)] p-[10px] text-white lg:rounded-[20px] lg:p-[14px]">
              <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-white/20">
                <MapPin aria-hidden="true" className="size-[20px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11.5px] font-bold uppercase tracking-[0.08em] text-white/75">Pinned location</span>
                <span className="block truncate text-[15px] font-bold">{values.line1 || 'Selected spot'}</span>
                {placeLine ? <span className="block truncate text-[12.5px] text-white/80">{placeLine}</span> : null}
              </span>
              <button type="button" onClick={() => setMapOpen(true)} className="rounded-[10px] bg-white px-[12px] py-[6px] text-[13px] font-bold text-brand">
                Change
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              className="flex w-full items-center gap-[10px] rounded-[16px] border border-dashed border-brand/40 bg-brand-popup-bg px-[12px] py-[10px] text-left text-[13.5px] lg:px-[14px] lg:py-[13px] lg:text-[14px] font-semibold text-brand transition-colors hover:border-brand"
            >
              <MapPinned aria-hidden="true" className="size-[19px] shrink-0" />
              <span className="flex-1">Prefer the map? Drop a pin on your location</span>
              <ChevronRight aria-hidden="true" className="size-[17px]" />
            </button>
          )}

          <Section title="Contact details" icon={UserRound}>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,150px)] gap-[8px] lg:grid-cols-1 lg:gap-[14px]">
              {field('fullName', 'Full name', UserRound, { autoComplete: 'name', maxLength: 100 })}
              {field('phone', 'Phone', Phone, { type: 'tel', inputMode: 'tel', autoComplete: 'tel-national', placeholder: '10-digit mobile', maxLength: 14 })}
            </div>
          </Section>

          <div className="order-last lg:order-none">
          <Section title="Save address as" icon={Bookmark}>
            <div role="radiogroup" aria-label="Address type" className="flex flex-wrap gap-[8px]">
              {ADDRESS_TYPES.map((type) => {
                const on = values.addressType === type.value;
                const Icon = TYPE_ICON[type.value] ?? MapPin;
                return (
                  <button
                    key={type.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => set('addressType', type.value)}
                    className={`inline-flex h-[36px] items-center gap-[7px] rounded-[12px] px-[14px] text-[13.5px] font-bold lg:h-[40px] lg:px-[16px] lg:text-[14px] transition-colors ${
                      on ? 'bg-brand text-white shadow-[0_6px_12px_rgba(1,66,170,0.25)]' : 'bg-white text-brand ring-1 ring-brand-popup-border hover:ring-brand'
                    }`}
                  >
                    <Icon aria-hidden="true" className="size-[16px]" /> {type.label}
                  </button>
                );
              })}
            </div>
            <label className="flex cursor-pointer items-center gap-[12px] rounded-[14px] bg-[#f8faff] px-[12px] py-[9px] lg:rounded-[16px] lg:px-[14px] lg:py-[12px]">
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-bold text-heading">Make this my default address</span>
                <span className="block text-[12.5px] text-ink-muted">Used for deliveries and checkout</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={values.isDefault}
                onChange={(event) => set('isDefault', event.target.checked)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="relative h-[26px] w-[46px] shrink-0 rounded-full bg-[#cbd5e1] transition-colors after:absolute after:left-[3px] after:top-[3px] after:size-[20px] after:rounded-full after:bg-white after:shadow after:transition-[left] peer-checked:bg-brand peer-checked:after:left-[23px] peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2"
              />
            </label>
          </Section>
          </div>
        </div>

        <Section title="Address" icon={House}>
          {field('line2', 'House / Flat no., Building', Building2, { optional: true, autoComplete: 'address-line2' })}
          {field('line1', 'Street, Area', MapIcon, { autoComplete: 'address-line1' })}
          <div className="grid grid-cols-2 gap-[8px] lg:gap-[14px]">
            <div>
              <label htmlFor={`${id}-state`} className="mb-[3px] block text-[12px] font-semibold text-ink-muted lg:mb-[6px] lg:text-[13px]">
                State
              </label>
              <PlaceSelect
                id={`${id}-state`}
                label="State"
                icon={Globe2}
                value={values.state}
                options={INDIAN_STATES}
                invalid={Boolean(errors.state)}
                describedBy={describedBy('state')}
                onChange={(state) =>
                  setValues((current) => ({
                    ...current,
                    state,
                    // A city from another state no longer fits - clear it so they pick again.
                    city: current.city && stateOfCity(current.city) && stateOfCity(current.city) !== state ? '' : current.city,
                  }))
                }
              />
              {error('state')}
            </div>
            <div>
              <label htmlFor={`${id}-city`} className="mb-[3px] block text-[12px] font-semibold text-ink-muted lg:mb-[6px] lg:text-[13px]">
                City
              </label>
              <PlaceSelect
                id={`${id}-city`}
                label="City"
                icon={MapPin}
                value={values.city}
                options={cityOptions(values.state)}
                allowCustom
                invalid={Boolean(errors.city)}
                describedBy={describedBy('city')}
                onChange={(city) =>
                  setValues((current) => ({ ...current, city, state: current.state || stateOfCity(city) || '' }))
                }
              />
              {error('city')}
            </div>
          </div>
          <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-[8px] lg:grid-cols-[150px_minmax(0,1fr)] lg:gap-[14px]">
            {field('pincode', 'PIN code', Hash, { inputMode: 'numeric', autoComplete: 'postal-code', maxLength: 6 })}
            {field('landmark', 'Landmark', Flag, { optional: true, placeholder: 'e.g. Near bus stand' })}
          </div>
          {/* India-only at launch: the country stays "India" (address-service default). */}
        </Section>
      </div>

      <div className="mt-[12px] flex gap-[10px] lg:mt-[20px] lg:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="h-[46px] flex-1 rounded-[14px] bg-white lg:h-[52px] lg:rounded-[16px] text-[15px] font-bold text-heading ring-1 ring-brand-popup-border transition-colors hover:ring-brand lg:w-[160px] lg:flex-none"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="flex h-[46px] flex-[2] items-center justify-center gap-[8px] rounded-[14px] bg-brand text-[15px] lg:h-[52px] lg:rounded-[16px] lg:text-[16px] font-bold text-white shadow-[0_10px_18px_rgba(1,66,170,0.3)] transition-colors hover:bg-[#013a96] disabled:cursor-wait disabled:opacity-70 lg:w-[240px] lg:flex-none"
        >
          {saving ? <Loader2 aria-hidden="true" className="size-[18px] animate-spin" /> : null}
          {saving ? 'Saving…' : 'Save address'}
        </button>
      </div>
    </form>
  );
}
