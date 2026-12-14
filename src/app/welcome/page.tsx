"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RequireSignIn } from "@/components/Shell";
import { Avatar, Btn, Field, Icon, Logo } from "@/components/ui";
import { searchPlaces } from "@/lib/geo";
import { getEntries } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { useUsername } from "@/lib/useUsername";
import { cn, fileToDataUrl } from "@/lib/util";


export default function Welcome() {
  return (
    <RequireSignIn>
      <Steps />
    </RequireSignIn>
  );
}

function Steps() {
  const { lib, updateProfile, startFresh } = useStore();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [username, setUsername] = useState(lib.user.username.startsWith("user_") ? "" : lib.user.username);
  const [name, setName] = useState(lib.user.displayName);
  const [city, setCity] = useState(lib.user.homeCity);
  const [avatar, setAvatar] = useState(lib.user.avatarUrl);
  const [keep, setKeep] = useState(true);
  const count = getEntries(lib).length;

  const { clean, error: usernameError } = useUsername(username, lib.user.username.startsWith("user_") ? "" : lib.user.username);
  const places = city.trim().length > 1 ? searchPlaces(city, 3) : [];

  const finish = () => {
    if (!keep) startFresh();
    updateProfile({ username: clean, displayName: name.trim() || clean, homeCity: city.trim(), avatarUrl: avatar, onboarded: true });
    router.replace("/");
  };

  return (
    <div className="onboarding-page">
      <header>
        <Logo />
        <button type="button" onClick={() => (usernameError ? setStep(1) : finish())}>
          Save &amp; exit
        </button>
      </header>
      <main className="onboarding-card">
        <div className="progress-head">
          <span>SET UP YOUR PROFILE</span>
          <code>{step} OF 3</code>
        </div>
        <div className="progress">
          <i style={{ width: `${step * 33.33}%` }} />
        </div>

        {step === 1 && (
          <form
            className="step-content"
            onSubmit={(e) => {
              e.preventDefault();
              if (!usernameError) setStep(2);
            }}
          >
            <div className="step-title">
              <h1>Pick a username</h1>
              <p>This is the link people use to find your diary.</p>
            </div>
            <Field label="USERNAME" value={username} onChange={(v) => setUsername(v.replace(/\s/g, ""))} required autoFocus maxLength={24} />
            {usernameError ? <p className="field-error">{usernameError}</p> : null}
            <div className="url-preview">
              <span>YOUR PROFILE</span>
              <code>
                afterset.app/<strong>{clean || "you"}</strong>
              </code>
            </div>
            <Field label="DISPLAY NAME" value={name} onChange={setName} />
            <button type="submit" className="ps-btn primary" disabled={!!usernameError}>
              Continue
            </button>
          </form>
        )}

        {step === 2 && (
          <div className="step-content">
            <div className="step-title">
              <h1>About you</h1>
              <p>Your home city is used for travel stats.</p>
            </div>
            <div className="avatar-upload">
              <label className="avatar-pick">
                <Avatar name={name || clean} url={avatar} size="lg" />
                <span className="avatar-pick-btn">
                  <Icon name="upload" size={15} />
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setAvatar(await fileToDataUrl(f, 400));
                  }}
                />
              </label>
              <span>
                <strong>Profile photo</strong>
                <small>JPG or PNG</small>
              </span>
            </div>
            <Field label="HOME CITY" value={city} onChange={setCity} />
            {places.length > 0 && !places.some((p) => p.city === city) && (
              <div className="city-options">
                {places.map((p) => (
                  <button type="button" key={p.city} className="city-result" onClick={() => setCity(p.city)}>
                    <strong>{p.city}</strong>
                    <span>{p.country}</span>
                  </button>
                ))}
              </div>
            )}
            <Btn primary onClick={() => setStep(3)}>
              Continue
            </Btn>
            <Btn onClick={() => setStep(3)}>Skip for now</Btn>
          </div>
        )}

        {step === 3 && (
          <div className="step-content">
            <div className="step-title">
              <h1>Bring your history</h1>
              <p>Start with what’s here, or start clean.</p>
            </div>
            {count > 0 && (
              <button type="button" className={cn("import-card", keep && "active")} onClick={() => setKeep(true)}>
                <div className="import-icon">
                  <Icon name="book" size={18} />
                </div>
                <p>
                  <strong>Keep the {count} shows in this browser</strong>
                  <span>Everything already in your diary stays</span>
                </p>
                {keep && <Icon name="check" size={15} />}
              </button>
            )}
            <button type="button" className={cn("import-card", (!keep || count === 0) && "active")} onClick={() => setKeep(false)}>
              <div className="import-icon">
                <Icon name="plus" size={18} />
              </div>
              <p>
                <strong>Start fresh</strong>
                <span>Add shows one by one</span>
              </p>
              {(!keep || count === 0) && <Icon name="check" size={15} />}
            </button>
            <div className="import-card disabled" aria-disabled="true">
              <div className="import-icon">S</div>
              <p>
                <strong>Import from setlist.fm</strong>
                <span>Your “attended” shows. Coming soon.</span>
              </p>
            </div>
            <Btn primary onClick={finish}>
              Finish setup
            </Btn>
          </div>
        )}

        <div className="step-dots">
          {[1, 2, 3].map((n) => (
            <button type="button" key={n} onClick={() => !usernameError && setStep(n)} className={n === step ? "active" : ""} aria-label={`Step ${n}`}>
              {n}
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
