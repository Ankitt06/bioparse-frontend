import {
    Pet,
    BreedCategory,
    ReviewCase,
    RecommendationResponse,
    Species,
} from "../types";

const BASE = "/api/v1";

export const api = {
    async listPets(): Promise<Pet[]> {
        const res = await fetch(`${BASE}/pets`);
        if (!res.ok) throw new Error("Failed to load pets");
        return res.json();
    },

    async createPet(payload: {
        name: string;
        species: Species;
        breed: string;
        age_months: number;
        sex: string;
        microchip_id?: string;
    }): Promise<Pet> {
        const res = await fetch(`${BASE}/pets`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to create pet");
        return res.json();
    },

    async listCategories(): Promise<BreedCategory[]> {
        const res = await fetch(`${BASE}/categories`);
        if (!res.ok) throw new Error("Failed to load categories");
        return res.json();
    },

    async createCategory(payload: {
        label: string;
        species: Species;
        breed_filter?: string;
        min_age_months: number;
        max_age_months: number;
    }): Promise<BreedCategory> {
        const res = await fetch(`${BASE}/categories`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to create category");
        return res.json();
    },

    async getUploadUrl(
        filename: string,
        petId: string
    ): Promise<{ report_id: string; upload_url: string }> {
        const res = await fetch(
            `${BASE}/reports/upload-url?filename=${encodeURIComponent(filename)}&pet_id=${encodeURIComponent(petId)}`,
            { method: "POST" }
        );
        if (!res.ok) throw new Error("Failed to request upload URL");
        return res.json();
    },

    async getUploadStatus(
        reportId: string
    ): Promise<{ report_id: string; status: string; case_id?: string }> {
        const res = await fetch(`${BASE}/reports/${reportId}/status`);
        if (!res.ok) throw new Error("Failed to check upload status");
        return res.json();
    },

    async listReviewQueue(): Promise<ReviewCase[]> {
        const res = await fetch(`${BASE}/review-queue`);
        if (!res.ok) throw new Error("Failed to load review queue");
        return res.json();
    },

    async approveCase(caseId: string, outcome = "RESOLVED"): Promise<void> {
        const res = await fetch(
            `${BASE}/cases/${caseId}/approve?outcome=${encodeURIComponent(outcome)}`,
            { method: "POST" }
        );
        if (!res.ok) throw new Error("Failed to approve case");
    },

    async addManualEvent(payload: {
        case_id: string;
        event_type:
        | "COMPLAINT"
        | "DIAGNOSIS"
        | "TEST_ORDERED"
        | "TEST_RESULT"
        | "TREATMENT"
        | "OUTCOME";
        name: string;
        details?: Record<string, unknown>;
    }): Promise<{ action: string; event_id: string }> {
        const res = await fetch(`${BASE}/events/manual`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to save manual clinical event");
        return res.json();
    },

    async getRecommendations(
        categoryId: string,
        complaints: string
    ): Promise<RecommendationResponse> {
        const res = await fetch(
            `${BASE}/recommendations/${categoryId}?complaints=${encodeURIComponent(complaints)}`
        );
        if (!res.ok) throw new Error("Failed to load recommendations");
        return res.json();
    },
};