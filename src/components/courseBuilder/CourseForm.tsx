// src/components/courseBuilder/CreateCourseForm.tsx
import {courseService} from "@/api/services";
import {useState} from "react";
import {useTranslation} from "react-i18next";
import {z} from "zod";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";
import {toast} from "sonner";
import {useNavigate} from "react-router-dom";
import {parsePriceEurosToCents} from "@/lib/price";
import type {ApiError} from "@/api/axios";

/**
 * Build the Zod schema for course creation.
 * - title: required, min 3 chars
 * - description: required, min 10 chars
 * - priceInput: optional (empty = free), must be >= 0 when provided
 */
const createCourseSchema = (t: (key: string) => string) => z.object({
    title: z.string().min(3, t("tutor.form_title_required")),
    description: z.string().min(10, t("tutor.form_description_required")),
    priceInput: z.string().refine((val) => {
        // Empty string is valid: means free course
        if (val.trim() === "") {
            return true;
        }
        // "0" is valid: means free course
        if (val.trim() === "0") {
            return true;
        }
        const cents = parsePriceEurosToCents(val);
        // parsePriceEurosToCents returns null for NaN or negative values
        return cents !== null && cents >= 0;
    }, t("tutor.form_price_positive")),
    sections: z.array(
        z.object({
            title: z.string().min(1, t("tutor.form_section_title_required")),
            position: z.number(),
            chapters: z.array(
                z.object({
                    title: z.string().min(1, t("tutor.form_chapter_title_required")),
                    position: z.number().optional(),
                })
            ),
        })
    ).optional(),
});

type CoursePayload = z.infer<ReturnType<typeof createCourseSchema>>;

/**
 * Map a backend error title to a field-level error.
 * Returns null if the error is not a known business error.
 */
function mapBackendErrorToFieldError(
    err: unknown,
    t: (key: string) => string
): Record<string, string> | null {
    if (!err || typeof err !== "object") {
        return null;
    }

    const apiError = err as ApiError;
    if (typeof apiError.title !== "string") {
        return null;
    }

    if (apiError.title === "course-already-exists") {
        return {title: t("tutor.course_already_exists")};
    }

    return null;
}

/**
 * Build the aria-describedby value for a field.
 * Combines help text id and error id when both are present.
 */
function buildDescribedBy(helpId: string, errorId: string | null): string {
    if (errorId) {
        return `${helpId} ${errorId}`;
    }
    return helpId;
}

export default function CreateCourseForm({sections}: { sections: any[] }) {
    const {t} = useTranslation();
    const [form, setForm] = useState<CoursePayload>({
        title: "",
        description: "",
        priceInput: "",
        sections: [],
    });
    const navigate = useNavigate();
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Clear only the error for the field being edited — no live revalidation
    const handleChange = (key: keyof CoursePayload, value: any) => {
        setForm((prev) => ({...prev, [key]: value}));
        setErrors((prev) => {
            if (prev[key]) {
                const next = {...prev};
                delete next[key];
                return next;
            }
            return prev;
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Step 1: Run Zod validation on the full payload — collects ALL field errors
        const payload = {...form, sections};
        const courseSchema = createCourseSchema(t);
        const validation = courseSchema.safeParse(payload);

        if (!validation.success) {
            const formatted: Record<string, string> = {};
            for (const issue of validation.error.issues) {
                formatted[issue.path.join(".")] = issue.message;
            }
            setErrors(formatted);
            return;
        }

        // Step 2: Build the price value for the API payload
        // Empty price is allowed and means free course (price = 0)
        const trimmedPrice = form.priceInput.trim();
        let priceCents: number;

        if (trimmedPrice === "") {
            // Empty price = free course
            priceCents = 0;
        } else {
            const parsed = parsePriceEurosToCents(trimmedPrice);
            if (parsed === null || parsed < 0) {
                // This should not happen because Zod already validated,
                // but guard defensively
                setErrors((prev) => ({...prev, priceInput: t("tutor.form_price_positive")}));
                return;
            }
            priceCents = parsed;
        }

        try {
            const apiPayload = {
                title: form.title,
                description: form.description,
                price: priceCents,
                sections,
            };

            const createdCourse = await courseService.createCourse(apiPayload);
            toast.success(t("tutor.course_created_success"));
            navigate(`/dashboard/tutor/course-builder/${createdCourse.id}`, {
                state: {course: createdCourse},
            });
        } catch (err: unknown) {
            // Try to map backend business error to a field-level error
            const fieldError = mapBackendErrorToFieldError(err, t);
            if (fieldError) {
                setErrors(fieldError);
                return;
            }

            toast.error(t("tutor.course_create_error"));
        }
    };

    const hasTitleError = Boolean(errors["title"]);
    const hasDescriptionError = Boolean(errors["description"]);
    const hasPriceError = Boolean(errors["priceInput"]);

    return (
        <form
            onSubmit={handleSubmit}
            className="bg-white p-6 rounded-xl shadow-md space-y-6 border border-gray-100"
            noValidate
        >
            <div className="space-y-2">
                <label htmlFor="course-title" className="font-medium text-sm">{t("tutor.form_course_title")}</label>
                <Input
                    id="course-title"
                    placeholder={t("tutor.form_title_placeholder")}
                    value={form.title}
                    onChange={(e) => handleChange("title", e.target.value)}
                    required
                    aria-required="true"
                    aria-invalid={hasTitleError ? true : undefined}
                    aria-describedby={buildDescribedBy(
                        "course-title-help",
                        hasTitleError ? "course-title-error" : null
                    )}
                />
                <p id="course-title-help" className="text-xs text-muted-foreground">
                    {t("tutor.form_title_help")}
                </p>
                {hasTitleError && (
                    <p id="course-title-error" className="text-sm text-red-600">{errors["title"]}</p>
                )}
            </div>

            <div className="space-y-2">
                <label htmlFor="course-description" className="font-medium text-sm">{t("tutor.description")}</label>
                <Textarea
                    id="course-description"
                    placeholder={t("tutor.form_description_placeholder")}
                    value={form.description}
                    onChange={(e) => handleChange("description", e.target.value)}
                    required
                    aria-required="true"
                    aria-invalid={hasDescriptionError ? true : undefined}
                    aria-describedby={buildDescribedBy(
                        "course-description-help",
                        hasDescriptionError ? "course-description-error" : null
                    )}
                />
                <p id="course-description-help" className="text-xs text-muted-foreground">
                    {t("tutor.form_description_help")}
                </p>
                {hasDescriptionError && (
                    <p id="course-description-error" className="text-sm text-red-600">{errors["description"]}</p>
                )}
            </div>

            <div className="space-y-2">
                <label htmlFor="course-price" className="font-medium text-sm">{t("tutor.form_price_label")}</label>
                <Input
                    id="course-price"
                    type="text"
                    placeholder="0"
                    value={form.priceInput}
                    onChange={(e) => handleChange("priceInput", e.target.value)}
                    aria-invalid={hasPriceError ? true : undefined}
                    aria-describedby={buildDescribedBy(
                        "course-price-help",
                        hasPriceError ? "course-price-error" : null
                    )}
                />
                <p id="course-price-help" className="text-xs text-muted-foreground">
                    {t("tutor.form_price_help")}
                </p>
                {hasPriceError && (
                    <p id="course-price-error" className="text-sm text-red-600">{errors["priceInput"]}</p>
                )}
            </div>

            <Button type="submit" className="w-full !bg-[#2A6AEE] !text-white hover:!bg-[#1f57ca]">
                {t("tutor.form_create_course")}
            </Button>
        </form>
    );
}