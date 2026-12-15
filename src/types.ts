export type Species = "CANINE" | "FELINE" | "AVIAN" | "EXOTIC";

export interface Pet {
    pet_id: string;
    name: string;
    species: Species;
    breed: string;
    age_months: number;
    sex: string;
    microchip_id?: string | null;
}

export interface BreedCategory {
    category_id: string;
    label: string;
    species: Species;
    breed_filter?: string | null;
    min_age_months: number;
    max_age_months: number;
}

export interface ReviewCase {
    case_id: string;
    pet_id: string;
    age_at_visit_months: number;
    status: string;
    review_status: string;
    notes?: string;
    created_at: string;
}

export interface RecommendedTest {
    name: string;
    frequency: string;
    abnormal_yield_pct: number;
    confidence_tier: "HIGH" | "MODERATE";
}

export interface RecommendedTreatment {
    name: string;
    used_in: string;
    resolved_pct: number;
    confidence_tier: "HIGH" | "MODERATE";
}

export interface RecommendationResponse {
    disclaimer?: string;
    category: string;
    suppressed?: boolean;
    message?: string;
    sample_size?: number;
    sparse_warning?: boolean;
    tests: RecommendedTest[];
    treatments: RecommendedTreatment[];
}