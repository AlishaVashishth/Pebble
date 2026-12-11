import React, { useState, useRef, useEffect } from 'react';
import { Check } from 'lucide-react';
import { TextField } from './TextField.tsx';
import { PasswordField } from './PasswordField.tsx';
import { GoogleButton } from './GoogleButton.tsx';
import { authContent, legalVersion } from '../../content.ts';
import { signUp, SignUpParams, saveConsent, getSavedSession } from '../../lib/auth.ts';
import { ApiError } from '../../lib/api.ts';

const TERMS_REQUIRED_ERROR = 'Please accept the Terms of Service and Privacy Policy to continue.';

interface SignUpFormProps {
  onSuccess: (name: string) => void;
  onSwitchToLogIn: () => void;
  onGoogleSignIn: () => void;
  isGoogleLoading?: boolean;
  externalError?: string | null;
  onClearExternalError?: () => void;
  onTriggerShake: () => void;
  onHoverStart?: (type?: string) => void;
  onHoverEnd?: () => void;
}

export const SignUpForm: React.FC<SignUpFormProps> = ({
  onSuccess,
  onSwitchToLogIn,
  onGoogleSignIn,
  isGoogleLoading = false,
  externalError = null,
  onClearExternalError,
  onTriggerShake,
  onHoverStart,
  onHoverEnd,
}) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayedError = error || externalError;

  const nameRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const confirmPasswordRef = useRef<HTMLInputElement | null>(null);
  const termsRef = useRef<HTMLInputElement | null>(null);
  const googleSignUpPendingRef = useRef(false);

  useEffect(() => {
    if (googleSignUpPendingRef.current && !isGoogleLoading) {
      if (getSavedSession() && !externalError) {
        saveConsent(legalVersion);
        googleSignUpPendingRef.current = false;
      } else if (externalError) {
        googleSignUpPendingRef.current = false;
      }
    }
  }, [isGoogleLoading, externalError]);

  useEffect(() => {
    return () => {
      if (googleSignUpPendingRef.current && getSavedSession()) {
        saveConsent(legalVersion);
        googleSignUpPendingRef.current = false;
      }
    };
  }, []);

  const validateField = (field: keyof typeof formData, value: string): string | undefined => {
    switch (field) {
      case 'name':
        if (!value.trim() || value.trim().length < 2) {
          return authContent.errors.nameRequired;
        }
        break;
      case 'email':
        if (!value.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
          return authContent.errors.emailInvalid;
        }
        break;
      case 'password':
        if (!value || value.length < 8) {
          return authContent.errors.passwordLength;
        }
        break;
      case 'confirmPassword':
        if (!value || value !== formData.password) {
          return authContent.errors.passwordMismatch;
        }
        break;
    }
    return undefined;
  };

  const handleChange = (field: keyof typeof formData) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setFormData((prev) => ({ ...prev, [field]: val }));
    setError(null);
    onClearExternalError?.();

    if (touched[field]) {
      const err = validateField(field, val);
      setErrors((prev) => ({ ...prev, [field]: err || '' }));
    }

    if (field === 'password' && touched.confirmPassword) {
      if (formData.confirmPassword && val !== formData.confirmPassword) {
        setErrors((prev) => ({ ...prev, confirmPassword: authContent.errors.passwordMismatch }));
      } else {
        setErrors((prev) => ({ ...prev, confirmPassword: '' }));
      }
    }
  };

  const handleBlur = (field: keyof typeof formData) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateField(field, formData[field]);
    setErrors((prev) => ({ ...prev, [field]: err || '' }));
  };

  const handleTermsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked;
    setAcceptedTerms(checked);
    setError(null);
    onClearExternalError?.();
    setTouched((prev) => ({ ...prev, acceptedTerms: true }));
    setErrors((prev) => ({
      ...prev,
      acceptedTerms: checked ? '' : TERMS_REQUIRED_ERROR,
    }));
  };

  const handleGoogleClick = () => {
    setError(null);
    onClearExternalError?.();

    if (!acceptedTerms) {
      setTouched((prev) => ({ ...prev, acceptedTerms: true }));
      setErrors((prev) => ({ ...prev, acceptedTerms: TERMS_REQUIRED_ERROR }));
      onTriggerShake();
      termsRef.current?.focus();
      return;
    }

    googleSignUpPendingRef.current = true;
    onGoogleSignIn();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    onClearExternalError?.();

    const newErrors: Record<string, string> = {};
    (['name', 'email', 'password', 'confirmPassword'] as const).forEach((f) => {
      const err = validateField(f, formData[f]);
      if (err) newErrors[f] = err;
    });
    if (!acceptedTerms) {
      newErrors.acceptedTerms = TERMS_REQUIRED_ERROR;
    }

    setTouched({
      name: true,
      email: true,
      password: true,
      confirmPassword: true,
      acceptedTerms: true,
    });
    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      onTriggerShake();
      if (newErrors.name) {
        nameRef.current?.focus();
      } else if (newErrors.email) {
        emailRef.current?.focus();
      } else if (newErrors.password) {
        passwordRef.current?.focus();
      } else if (newErrors.confirmPassword) {
        confirmPasswordRef.current?.focus();
      } else if (newErrors.acceptedTerms) {
        termsRef.current?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const params: SignUpParams = {
        name: formData.name,
        email: formData.email,
        password: formData.password,
      };
      const res = await signUp(params);
      saveConsent(legalVersion);
      onSuccess(res.user.name);
    } catch (err: any) {
      if (import.meta.env.DEV) {
        console.error('Sign up error:', err);
      }
      const msg = err?.message || authContent.errors.genericFailure;
      setError(msg);
      onTriggerShake();
    } finally {
      setIsSubmitting(false);
    }
  };

  const isMatched =
    formData.confirmPassword.length > 0 &&
    formData.confirmPassword === formData.password;

  const basePath = typeof window !== 'undefined' ? window.location.pathname : '/';
  const termsHref = `${basePath}#terms`;
  const privacyHref = `${basePath}#privacy`;

  return (
    <form onSubmit={handleSubmit} className="w-full flex flex-col gap-2.5" noValidate>
      {/* 4 Fields */}
      <TextField
        ref={nameRef}
        placeholder={authContent.fields.name.placeholder}
        aria-label={authContent.fields.name.label}
        autoComplete="name"
        value={formData.name}
        onChange={handleChange('name')}
        onBlur={handleBlur('name')}
        error={touched.name ? errors.name : undefined}
        disabled={isSubmitting || isGoogleLoading}
        onHoverStart={onHoverStart}
        onHoverEnd={onHoverEnd}
      />

      <TextField
        ref={emailRef}
        type="email"
        placeholder={authContent.fields.email.placeholder}
        aria-label={authContent.fields.email.label}
        autoComplete="email"
        value={formData.email}
        onChange={handleChange('email')}
        onBlur={handleBlur('email')}
        error={touched.email ? errors.email : undefined}
        disabled={isSubmitting || isGoogleLoading}
        onHoverStart={onHoverStart}
        onHoverEnd={onHoverEnd}
      />

      <PasswordField
        ref={passwordRef}
        placeholder={authContent.fields.password.placeholder}
        aria-label={authContent.fields.password.label}
        autoComplete="new-password"
        value={formData.password}
        onChange={handleChange('password')}
        onBlur={handleBlur('password')}
        error={touched.password ? errors.password : undefined}
        showStrength={true}
        disabled={isSubmitting || isGoogleLoading}
        onHoverStart={onHoverStart}
        onHoverEnd={onHoverEnd}
      />

      <PasswordField
        ref={confirmPasswordRef}
        placeholder={authContent.fields.confirmPassword.placeholder}
        aria-label={authContent.fields.confirmPassword.label}
        autoComplete="new-password"
        value={formData.confirmPassword}
        onChange={handleChange('confirmPassword')}
        onBlur={handleBlur('confirmPassword')}
        error={touched.confirmPassword ? errors.confirmPassword : undefined}
        showMatchCheck={true}
        isMatched={isMatched}
        disabled={isSubmitting || isGoogleLoading}
        onHoverStart={onHoverStart}
        onHoverEnd={onHoverEnd}
      />

      {/* Required Terms & Privacy Consent Tick-Box */}
      <div className="flex flex-col gap-1 pt-0.5 select-none">
        <div className="flex items-start gap-2.5">
          <label
            htmlFor="signup-accept-terms"
            onMouseEnter={() => onHoverStart?.('button')}
            onMouseLeave={onHoverEnd}
            className="relative inline-flex items-center justify-center shrink-0 mt-0.5 cursor-pointer"
          >
            <input
              ref={termsRef}
              id="signup-accept-terms"
              type="checkbox"
              checked={acceptedTerms}
              onChange={handleTermsChange}
              disabled={isSubmitting || isGoogleLoading}
              aria-label="I agree to the Terms of Service and Privacy Policy"
              aria-invalid={Boolean(touched.acceptedTerms && errors.acceptedTerms)}
              aria-describedby={
                touched.acceptedTerms && errors.acceptedTerms ? 'signup-terms-error' : undefined
              }
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className={`relative w-[20px] h-[20px] rounded-[6px] flex items-center justify-center overflow-hidden transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-[#6C5CFF]/45 peer-focus-visible:ring-offset-1 ${acceptedTerms
                ? 'border border-transparent shadow-[0_2px_8px_rgba(108,92,255,0.28)]'
                : touched.acceptedTerms && errors.acceptedTerms
                  ? 'border border-[#D9485F] bg-white'
                  : 'border border-[#D1D1D9] bg-white hover:border-[#9E9EA8]'
                }`}
            >
              <span
                className={`absolute inset-0 transition-opacity duration-200 ${acceptedTerms ? 'opacity-100' : 'opacity-0'
                  }`}
                style={{ background: 'linear-gradient(135deg, #6C5CFF 0%, #3CC8FF 100%)' }}
              />
              <Check
                className={`relative z-10 w-3.5 h-3.5 text-white stroke-[3] transition-all duration-200 ${acceptedTerms ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
                  }`}
              />
            </span>
          </label>

          <span className="text-[12px] text-[#55555D] leading-snug">
            <label
              htmlFor="signup-accept-terms"
              onMouseEnter={() => onHoverStart?.('button')}
              onMouseLeave={onHoverEnd}
              className="cursor-pointer"
            >
              I agree to the{' '}
            </label>
            <a
              href={termsHref}
              target="_blank"
              rel="noopener noreferrer"
              onMouseEnter={() => onHoverStart?.('button')}
              onMouseLeave={onHoverEnd}
              className="text-[#111113] font-medium hover:underline cursor-pointer"
            >
              {authContent.footer.signup.termsLinkText}
            </a>
            <label
              htmlFor="signup-accept-terms"
              onMouseEnter={() => onHoverStart?.('button')}
              onMouseLeave={onHoverEnd}
              className="cursor-pointer"
            >
              {' '}
              and{' '}
            </label>
            <a
              href={privacyHref}
              target="_blank"
              rel="noopener noreferrer"
              onMouseEnter={() => onHoverStart?.('button')}
              onMouseLeave={onHoverEnd}
              className="text-[#111113] font-medium hover:underline cursor-pointer"
            >
              {authContent.footer.signup.privacyLinkText}
            </a>
          </span>
        </div>

        {touched.acceptedTerms && errors.acceptedTerms && (
          <p
            id="signup-terms-error"
            role="alert"
            className="text-[12px] text-[#D9485F] pl-[30px] leading-tight"
          >
            {errors.acceptedTerms}
          </p>
        )}
      </div>

      {/* Red Error Alert near submit button */}
      {displayedError && (
        <div
          role="alert"
          className="w-full rounded-[12px] bg-[#D9485F]/10 border border-[#D9485F]/25 px-3.5 py-2.5 text-[13px] text-[#D9485F] flex items-center justify-between gap-2 leading-snug"
        >
          <div className="flex-1">
            <span>{displayedError}</span>
            {displayedError.toLowerCase().includes('already registered') && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  onClearExternalError?.();
                  onSwitchToLogIn();
                }}
                className="ml-1.5 underline font-semibold text-[#D9485F] hover:text-[#B82D44] cursor-pointer inline-flex items-center"
              >
                Log in
              </button>
            )}
          </div>
        </div>
      )}

      {/* Primary Submit Button: Solid near-black #111113 */}
      <button
        type="submit"
        disabled={isSubmitting || isGoogleLoading}
        onMouseEnter={() => onHoverStart?.('button')}
        onMouseLeave={onHoverEnd}
        className="w-full h-[44px] rounded-[12px] bg-[#111113] hover:bg-[#222226] text-white text-[15px] font-semibold flex items-center justify-center transition-all duration-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:pointer-events-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#111113]/30"
      >
        {isSubmitting ? (
          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
        ) : (
          <span>{authContent.submit.signup}</span>
        )}
      </button>

      {/* Hairline Divider */}
      <div className="flex items-center gap-3 my-0.5 select-none">
        <div className="flex-1 h-px bg-[#E2E2E7]" />
        <span className="text-[12px] text-[#8A8A90] font-normal">{authContent.divider.signup}</span>
        <div className="flex-1 h-px bg-[#E2E2E7]" />
      </div>

      {/* Continue with Google */}
      <GoogleButton
        onClick={handleGoogleClick}
        isLoading={isGoogleLoading}
        disabled={isSubmitting}
        onHoverStart={onHoverStart}
        onHoverEnd={onHoverEnd}
      />

      {/* Switch to Log in */}
      <div className="flex flex-col items-center mt-0.5 text-center select-none">
        <p className="text-[12px] sm:text-[13px] text-[#8A8A90]">
          {authContent.footer.signup.switchPrompt}{' '}
          <button
            type="button"
            onClick={() => {
              setError(null);
              onClearExternalError?.();
              onSwitchToLogIn();
            }}
            onMouseEnter={() => onHoverStart?.('button')}
            onMouseLeave={onHoverEnd}
            className="text-[#111113] font-semibold hover:underline transition-colors focus:outline-none"
          >
            {authContent.footer.signup.switchAction}
          </button>
        </p>
      </div>
    </form>
  );
};
