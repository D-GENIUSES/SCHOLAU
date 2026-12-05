"use client";

import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useScholauApi } from "@scholau/api/react";
import { newRequestKey } from "@scholau/api";
import { registrationAcademicMetadata, registrationAcademicSchema, type RegistrationAcademicInput } from "@scholau/core";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { UniversitySelect } from "@/components/auth/university-select";
import { RegistrationStudyFields } from "@/components/auth/registration-study-fields";

/** Google accounts collect the same study details as email signup, not just catalogue universities. */
export function RegistrationStudyProfileForm({ initialValues, onCompleted }: {
  initialValues: RegistrationAcademicInput | null;
  onCompleted: (hasCatalogueProfile: boolean) => void;
}) {
  const api = useScholauApi();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const intent = useRef<{ selection: string; requestKey: string } | null>(null);
  const form = useForm<RegistrationAcademicInput>({
    resolver: zodResolver(registrationAcademicSchema),
    defaultValues: { universitySlug: "", faculty: "", department: "", ...initialValues, catalogProfile: undefined },
  });
  const save = async (values: RegistrationAcademicInput) => {
    setError(null);
    try {
      // Self-reported details do not grant enrollment or roles. Catalogue IDs still
      // pass through the existing server-side relationship/permission validation.
      if (values.catalogProfile) {
        const selection = JSON.stringify(values.catalogProfile);
        if (intent.current?.selection !== selection) intent.current = { selection, requestKey: newRequestKey() };
        await api.setAcademicProfile({ ...values.catalogProfile, requestKey: intent.current.requestKey });
      }
      const client = getBrowserSupabase();
      const result = await client.auth.updateUser({ data: registrationAcademicMetadata(values) });
      if (result.error) throw result.error;
      // Server route guards read JWT metadata, not just the returned user object.
      const refreshed = await client.auth.refreshSession();
      if (refreshed.error) throw refreshed.error;
      await queryClient.invalidateQueries({ queryKey: ["scholau", "profile"] });
      onCompleted(Boolean(values.catalogProfile));
    } catch {
      setError("Your study details could not be saved. Check your connection and try again.");
    }
  };
  return <form noValidate onSubmit={event => void form.handleSubmit(save)(event)} className="flex flex-col gap-5">
    {error ? <Alert tone="error" role="alert">{error}</Alert> : null}
    <Controller control={form.control} name="universitySlug" render={({ field }) => <UniversitySelect value={field.value} onBlur={field.onBlur} inputRef={field.ref} error={form.formState.errors.universitySlug?.message} onChange={value => {
      field.onChange(value);
      form.setValue("faculty", ""); form.setValue("department", ""); form.setValue("catalogProfile", undefined);
      form.setValue("currentSemester", "" as RegistrationAcademicInput["currentSemester"]);
    }} />} />
    <RegistrationStudyFields form={form} />
    <Button type="submit" loading={form.formState.isSubmitting}>Continue</Button>
  </form>;
}
