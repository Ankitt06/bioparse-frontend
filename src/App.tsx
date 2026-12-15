import React, { useEffect, useState } from "react";
import {
  AppBar,
  Toolbar,
  Typography,
  Container,
  Box,
  Tabs,
  Tab,
  Badge,
  Button,
  Paper,
  Grid,
  TextField,
  MenuItem,
  Alert,
  Chip,
  Stack,
  Divider,
  CircularProgress,
} from "@mui/material";
import {
  Pets as PetsIcon,
  CloudUpload as UploadIcon,
  WarningAmber as WarningIcon,
  CheckCircleOutlined as CheckIcon,
  Timeline as TimelineIcon,
  AddCircleOutlined as AddIcon,
  Category as CategoryIcon,
  Search as SearchIcon,
  AutoAwesome as SparklesIcon,
} from "@mui/icons-material";
import { api } from "./api/client";
import {
  Pet,
  BreedCategory,
  ReviewCase,
  RecommendationResponse,
  Species,
} from "./types";

export default function App() {
  const [tabIndex, setTabIndex] = useState<number>(0);
  const [pets, setPets] = useState<Pet[]>([]);
  const [categories, setCategories] = useState<BreedCategory[]>([]);
  const [reviewQueue, setReviewQueue] = useState<ReviewCase[]>([]);
  const [selectedPetId, setSelectedPetId] = useState<string>("");

  // Cohort Recommendation State
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [complaints, setComplaints] = useState<string>("lethargy, polydipsia");
  const [recs, setRecs] = useState<RecommendationResponse | null>(null);
  const [loadingRecs, setLoadingRecs] = useState(false);

  // PDF Upload State
  const [uploadStatus, setUploadStatus] = useState<string>("");
  const [uploadSeverity, setUploadSeverity] = useState<"info" | "success" | "error">("info");

  // New Pet Form State
  const [petName, setPetName] = useState("");
  const [species, setSpecies] = useState<Species>("CANINE");
  const [breed, setBreed] = useState("");
  const [ageMonths, setAgeMonths] = useState<number>(36);
  const [sex, setSex] = useState("NEUTERED_M");

  // New Category Form State
  const [catLabel, setCatLabel] = useState("");
  const [catSpecies, setCatSpecies] = useState<Species>("CANINE");
  const [catBreed, setCatBreed] = useState("");
  const [catMinAge, setCatMinAge] = useState<number>(0);
  const [catMaxAge, setCatMaxAge] = useState<number>(180);

  // Manual Entry State
  const [manualCaseId, setManualCaseId] = useState("");
  const [manualType, setManualType] = useState<
    "COMPLAINT" | "DIAGNOSIS" | "TEST_ORDERED" | "TEST_RESULT" | "TREATMENT" | "OUTCOME"
  >("DIAGNOSIS");
  const [manualName, setManualName] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [manualFeedback, setManualFeedback] = useState("");

  const refreshAll = async () => {
    try {
      const [p, c, r] = await Promise.all([
        api.listPets(),
        api.listCategories(),
        api.listReviewQueue(),
      ]);
      setPets(p);
      setCategories(c);
      setReviewQueue(r);
      if (p.length > 0 && !selectedPetId) setSelectedPetId(p[0].pet_id);
      if (c.length > 0 && !selectedCategory) setSelectedCategory(c[0].category_id);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  const handleCreatePet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!petName || !breed) return;
    const created = await api.createPet({
      name: petName,
      species,
      breed,
      age_months: Number(ageMonths),
      sex,
    });
    setPetName("");
    setBreed("");
    setSelectedPetId(created.pet_id);
    await refreshAll();
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catLabel) return;
    const created = await api.createCategory({
      label: catLabel,
      species: catSpecies,
      breed_filter: catBreed || undefined,
      min_age_months: Number(catMinAge),
      max_age_months: Number(catMaxAge),
    });
    setCatLabel("");
    setCatBreed("");
    setSelectedCategory(created.category_id);
    await refreshAll();
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedPetId) {
      setUploadSeverity("error");
      setUploadStatus("Select or register a pet first before uploading a report.");
      return;
    }

    try {
      setUploadSeverity("info");
      setUploadStatus("1/3 Requesting secure S3 pre-signed URL...");
      const { report_id, upload_url } = await api.getUploadUrl(file.name, selectedPetId);

      setUploadStatus("2/3 Uploading lab PDF directly to Amazon S3...");
      await fetch(upload_url, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": "application/pdf" },
      });

      setUploadStatus("3/3 Triggered AWS Lambda + Gemini extraction. Polling status...");
      let attempts = 0;
      const timer = setInterval(async () => {
        attempts += 1;
        const st = await api.getUploadStatus(report_id);
        if (st.status === "COMPLETED") {
          clearInterval(timer);
          setUploadSeverity("success");
          setUploadStatus(`Extraction complete! Case ${st.case_id?.slice(0, 8)} created.`);
          await refreshAll();
        } else if (attempts >= 15) {
          clearInterval(timer);
          setUploadSeverity("info");
          setUploadStatus("Upload queued. Check HITL Review Queue shortly.");
        }
      }, 2000);
    } catch {
      setUploadSeverity("error");
      setUploadStatus("Upload failed. Verify backend and S3 CORS settings.");
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCaseId || !manualName) return;
    const res = await api.addManualEvent({
      case_id: manualCaseId,
      event_type: manualType,
      name: manualName,
      details: manualNote ? { note: manualNote } : {},
    });
    setManualFeedback(`Saved (${res.action}) — Event ID ${res.event_id.slice(0, 8)}`);
    setManualName("");
    setManualNote("");
  };

  const handleFetchRecs = async () => {
    if (!selectedCategory) return;
    setLoadingRecs(true);
    try {
      const data = await api.getRecommendations(selectedCategory, complaints);
      setRecs(data);
    } finally {
      setLoadingRecs(false);
    }
  };

  const handleApprove = async (caseId: string) => {
    await api.approveCase(caseId, "RESOLVED");
    await refreshAll();
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar position="sticky" color="default" elevation={0} sx={{ bgcolor: "background.paper", borderBottom: "1px solid #1e293b" }}>
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ justifyContent: "space-between", flexWrap: "wrap", py: 1, gap: 2 }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <Box
                sx={{
                  p: 1,
                  borderRadius: 2,
                  bgcolor: "rgba(16, 185, 129, 0.12)",
                  border: "1px solid rgba(16, 185, 129, 0.3)",
                  display: "flex",
                }}
              >
                <PetsIcon color="primary" />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                  BioParse AI
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Veterinary Clinical Document Intelligence & Cohort Decision Support
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
              <Tabs
                value={tabIndex}
                onChange={(_, val) => setTabIndex(val)}
                textColor="primary"
                indicatorColor="primary"
              >
                <Tab label="Cohort Recommendations" />
                <Tab label="Pet Intake & PDF Upload" />
                <Tab
                  label={
                    <Badge badgeContent={reviewQueue.length} color="warning" sx={{ pr: 1.5 }}>
                      HITL Review
                    </Badge>
                  }
                />
              </Tabs>

              <Button
                variant="outlined"
                size="small"
                startIcon={<TimelineIcon color="primary" />}
                href="/grafana/"
                target="_blank"
                rel="noreferrer"
              >
                Grafana
              </Button>
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: 4 }}>
        {/* TAB 0: COHORT DECISION SUPPORT */}
        {tabIndex === 0 && (
          <Stack spacing={3}>
            <Paper sx={{ p: 3 }}>
              <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2.5 }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <SparklesIcon color="primary" fontSize="small" />
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    Query Historical Veterinary Cohort Patterns
                  </Typography>
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  {pets.length} Pets • {categories.length} Categories
                </Typography>
              </Stack>

              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Breed / Age Category"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                  >
                    {categories.map((c) => (
                      <MenuItem key={c.category_id} value={c.category_id}>
                        {c.label} ({c.species} • {c.min_age_months}-{c.max_age_months}m)
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                <Grid size={{ xs: 12, md: 5 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Presenting Complaints"
                    value={complaints}
                    onChange={(e) => setComplaints(e.target.value)}
                    placeholder="e.g. lethargy, polydipsia, vomiting"
                  />
                </Grid>

                <Grid size={{ xs: 12, md: 3 }}>
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={handleFetchRecs}
                    disabled={loadingRecs || !selectedCategory}
                    startIcon={loadingRecs ? <CircularProgress size={16} /> : <SearchIcon />}
                    sx={{ height: 40 }}
                  >
                    {loadingRecs ? "Analyzing..." : "Get Decision Support"}
                  </Button>
                </Grid>
              </Grid>
            </Paper>

            {recs && (
              <Stack spacing={2.5}>
                {recs.suppressed ? (
                  <Alert severity="warning">{recs.message}</Alert>
                ) : (
                  <>
                    <Alert
                      severity="info"
                      action={
                        <Chip
                          size="small"
                          color="primary"
                          label={`Cohort Size: n = ${recs.sample_size}`}
                        />
                      }
                    >
                      {recs.disclaimer}
                    </Alert>

                    {recs.sparse_warning && (
                      <Alert severity="warning">
                        Sparse Cohort Warning (n &lt; 10): Use clinical judgment; sample size is still growing.
                      </Alert>
                    )}

                    <Grid container spacing={3}>
                      <Grid size={{ xs: 12, md: 6 }}>
                        <Paper sx={{ p: 3, height: "100%" }}>
                          <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                            Recommended Diagnostic Tests & Screenings
                          </Typography>
                          <Divider sx={{ my: 1.5 }} />
                          {recs.tests.length === 0 ? (
                            <Typography variant="body2" color="text.secondary">
                              No historical tests recorded in this category yet.
                            </Typography>
                          ) : (
                            <Stack spacing={1.5}>
                              {recs.tests.map((t) => (
                                <Paper
                                  key={t.name}
                                  variant="outlined"
                                  sx={{
                                    p: 2,
                                    bgcolor: "background.default",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                  }}
                                >
                                  <Box>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                      {t.name}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                      Ordered in {t.frequency} cases • Abnormal yield: {t.abnormal_yield_pct}%
                                    </Typography>
                                  </Box>
                                  <Chip size="small" color="primary" variant="outlined" label={t.confidence_tier} />
                                </Paper>
                              ))}
                            </Stack>
                          )}
                        </Paper>
                      </Grid>

                      <Grid size={{ xs: 12, md: 6 }}>
                        <Paper sx={{ p: 3, height: "100%" }}>
                          <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                            Historical Treatment Considerations
                          </Typography>
                          <Divider sx={{ my: 1.5 }} />
                          {recs.treatments.length === 0 ? (
                            <Typography variant="body2" color="text.secondary">
                              No historical treatments recorded in this category yet.
                            </Typography>
                          ) : (
                            <Stack spacing={1.5}>
                              {recs.treatments.map((tx) => (
                                <Paper
                                  key={tx.name}
                                  variant="outlined"
                                  sx={{
                                    p: 2,
                                    bgcolor: "background.default",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                  }}
                                >
                                  <Box>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                      {tx.name}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                      Used in {tx.used_in} cases • Resolved rate: {tx.resolved_pct}%
                                    </Typography>
                                  </Box>
                                  <Chip size="small" color="secondary" variant="outlined" label={tx.confidence_tier} />
                                </Paper>
                              ))}
                            </Stack>
                          )}
                        </Paper>
                      </Grid>
                    </Grid>
                  </>
                )}
              </Stack>
            )}
          </Stack>
        )}

        {/* TAB 1: PET INTAKE, PDF UPLOAD & MANUAL ENTRY */}
        {tabIndex === 1 && (
          <Grid container spacing={3}>
            {/* Upload Lab PDF */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, height: "100%" }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 2 }}>
                  <UploadIcon color="primary" fontSize="small" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Upload Veterinary Lab Report (PDF)
                  </Typography>
                </Stack>

                <Stack spacing={2}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Select Registered Pet"
                    value={selectedPetId}
                    onChange={(e) => setSelectedPetId(e.target.value)}
                  >
                    {pets.map((p) => (
                      <MenuItem key={p.pet_id} value={p.pet_id}>
                        {p.name} ({p.species} • {p.breed} • {p.age_months}m)
                      </MenuItem>
                    ))}
                  </TextField>

                  <Button
                    component="label"
                    variant="outlined"
                    sx={{
                      py: 4,
                      borderStyle: "dashed",
                      borderWidth: 2,
                      flexDirection: "column",
                      gap: 0.5,
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Choose PDF Lab Report
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Uploads to S3 -&gt; AWS Lambda -&gt; Gemini Pydantic Extractor
                    </Typography>
                    <input type="file" accept="application/pdf" hidden onChange={handlePdfUpload} />
                  </Button>

                  {uploadStatus && <Alert severity={uploadSeverity}>{uploadStatus}</Alert>}
                </Stack>
              </Paper>
            </Grid>

            {/* Register New Pet */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper component="form" onSubmit={handleCreatePet} sx={{ p: 3, height: "100%" }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 2 }}>
                  <AddIcon color="secondary" fontSize="small" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Register New Pet Patient
                  </Typography>
                </Stack>

                <Stack spacing={2}>
                  <Grid container spacing={1.5}>
                    <Grid size={{ xs: 6 }}>
                      <TextField
                        fullWidth
                        required
                        size="small"
                        label="Pet Name"
                        value={petName}
                        onChange={(e) => setPetName(e.target.value)}
                      />
                    </Grid>
                    <Grid size={{ xs: 6 }}>
                      <TextField
                        select
                        fullWidth
                        size="small"
                        label="Species"
                        value={species}
                        onChange={(e) => setSpecies(e.target.value as Species)}
                      >
                        <MenuItem value="CANINE">CANINE (Dog)</MenuItem>
                        <MenuItem value="FELINE">FELINE (Cat)</MenuItem>
                        <MenuItem value="AVIAN">AVIAN (Bird)</MenuItem>
                        <MenuItem value="EXOTIC">EXOTIC</MenuItem>
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 6 }}>
                      <TextField
                        fullWidth
                        required
                        size="small"
                        label="Breed"
                        value={breed}
                        onChange={(e) => setBreed(e.target.value)}
                      />
                    </Grid>
                    <Grid size={{ xs: 6 }}>
                      <TextField
                        fullWidth
                        required
                        size="small"
                        type="number"
                        label="Age (months)"
                        value={ageMonths}
                        onChange={(e) => setAgeMonths(Number(e.target.value))}
                      />
                    </Grid>
                  </Grid>

                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Sex"
                    value={sex}
                    onChange={(e) => setSex(e.target.value)}
                  >
                    <MenuItem value="NEUTERED_M">Neutered Male</MenuItem>
                    <MenuItem value="SPAYED_F">Spayed Female</MenuItem>
                    <MenuItem value="M">Intact Male</MenuItem>
                    <MenuItem value="F">Intact Female</MenuItem>
                  </TextField>

                  <Button type="submit" variant="contained" color="secondary">
                    Save Pet Record
                  </Button>
                </Stack>
              </Paper>
            </Grid>

            {/* Add Extensible Cohort Category */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper component="form" onSubmit={handleCreateCategory} sx={{ p: 3 }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 2 }}>
                  <CategoryIcon color="primary" fontSize="small" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Add Extensible Cohort Category
                  </Typography>
                </Stack>

                <Stack spacing={2}>
                  <TextField
                    fullWidth
                    required
                    size="small"
                    label="Category Label"
                    placeholder="e.g. Senior Golden Retrievers 7+ yrs"
                    value={catLabel}
                    onChange={(e) => setCatLabel(e.target.value)}
                  />
                  <Grid container spacing={1.5}>
                    <Grid size={{ xs: 6 }}>
                      <TextField
                        select
                        fullWidth
                        size="small"
                        label="Species"
                        value={catSpecies}
                        onChange={(e) => setCatSpecies(e.target.value as Species)}
                      >
                        <MenuItem value="CANINE">CANINE</MenuItem>
                        <MenuItem value="FELINE">FELINE</MenuItem>
                        <MenuItem value="AVIAN">AVIAN</MenuItem>
                        <MenuItem value="EXOTIC">EXOTIC</MenuItem>
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 6 }}>
                      <TextField
                        fullWidth
                        size="small"
                        label="Breed Filter (optional)"
                        value={catBreed}
                        onChange={(e) => setCatBreed(e.target.value)}
                      />
                    </Grid>
                    <Grid size={{ xs: 6 }}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        label="Min Age (months)"
                        value={catMinAge}
                        onChange={(e) => setCatMinAge(Number(e.target.value))}
                      />
                    </Grid>
                    <Grid size={{ xs: 6 }}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        label="Max Age (months)"
                        value={catMaxAge}
                        onChange={(e) => setCatMaxAge(Number(e.target.value))}
                      />
                    </Grid>
                  </Grid>
                  <Button type="submit" variant="contained">
                    Create Cohort Category
                  </Button>
                </Stack>
              </Paper>
            </Grid>

            {/* Manual Admin Clinical Event Entry */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper component="form" onSubmit={handleManualSubmit} sx={{ p: 3 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
                  Manual Clinical Entry (With 48h Duplicate Check)
                </Typography>

                <Stack spacing={2}>
                  <TextField
                    fullWidth
                    required
                    size="small"
                    label="Case UUID"
                    value={manualCaseId}
                    onChange={(e) => setManualCaseId(e.target.value)}
                  />
                  <Grid container spacing={1.5}>
                    <Grid size={{ xs: 5 }}>
                      <TextField
                        select
                        fullWidth
                        size="small"
                        label="Event Type"
                        value={manualType}
                        onChange={(e) => setManualType(e.target.value as typeof manualType)}
                      >
                        <MenuItem value="COMPLAINT">COMPLAINT</MenuItem>
                        <MenuItem value="DIAGNOSIS">DIAGNOSIS</MenuItem>
                        <MenuItem value="TEST_ORDERED">TEST_ORDERED</MenuItem>
                        <MenuItem value="TEST_RESULT">TEST_RESULT</MenuItem>
                        <MenuItem value="TREATMENT">TREATMENT</MenuItem>
                        <MenuItem value="OUTCOME">OUTCOME</MenuItem>
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 7 }}>
                      <TextField
                        fullWidth
                        required
                        size="small"
                        label="Event Name"
                        placeholder="e.g. Subcutaneous Fluids"
                        value={manualName}
                        onChange={(e) => setManualName(e.target.value)}
                      />
                    </Grid>
                  </Grid>
                  <TextField
                    fullWidth
                    size="small"
                    label="Optional Note / Value"
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                  />
                  <Button type="submit" variant="outlined">
                    Record & Reconcile Event
                  </Button>
                  {manualFeedback && <Alert severity="success">{manualFeedback}</Alert>}
                </Stack>
              </Paper>
            </Grid>
          </Grid>
        )}

        {/* TAB 2: HITL REVIEW QUEUE */}
        {tabIndex === 2 && (
          <Paper sx={{ p: 3 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 2.5 }}>
              <WarningIcon color="warning" />
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                Human-in-the-Loop (HITL) Extraction Verification Queue
              </Typography>
            </Stack>

            {reviewQueue.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No low-confidence extractions pending review. Verified cases are anonymized into the knowledge base.
              </Typography>
            ) : (
              <Stack spacing={2}>
                {reviewQueue.map((c) => (
                  <Paper
                    key={c.case_id}
                    variant="outlined"
                    sx={{
                      p: 2.5,
                      bgcolor: "background.default",
                      borderColor: "warning.main",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 2,
                    }}
                  >
                    <Box>
                      <Typography variant="caption" color="warning.main" sx={{ fontFamily: "monospace" }}>
                        Case ID: {c.case_id}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {c.notes || "Extracted veterinary report"}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Age at visit: {c.age_at_visit_months} months • Status: {c.review_status}
                      </Typography>
                    </Box>
                    <Button
                      variant="contained"
                      color="primary"
                      size="small"
                      startIcon={<CheckIcon />}
                      onClick={() => handleApprove(c.case_id)}
                    >
                      Verify & Promote to Anonymized KB
                    </Button>
                  </Paper>
                ))}
              </Stack>
            )}
          </Paper>
        )}
      </Container>
    </Box>
  );
}