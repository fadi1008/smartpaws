# SmartPaws 🐾

**A collaborative mobile platform for animal protection in Tunisia, with an AI skin-disease diagnosis for dogs.**

Final-year project (PFE), *Licence en Sciences Informatique, Génie Logiciel et Systèmes d'Information*,
ISIMM (University of Monastir), 2025/2026. Built by **Fadi Bellalah** and **Mouhamed Alaa Boumenjel**.

![SmartPaws](docs/screenshots/00-thumbnail.png)

## What it does

SmartPaws connects volunteers, animal-welfare associations and platform admins:

- **Reports**: report an animal in danger with photos, region, exact location and priority, then follow its status.
- **Adoption**: publish animals for adoption (species, age, health, vaccination) and contact the owner.
- **Invoices**: associations upload vet invoices, and the community can follow payment and funding.
- **Claims**: users send claims, and admins answer them from the app.
- **Notifications**: in-app and Expo push notifications, including regional alerts.
- **AI assistant**: a chatbot for questions about animals, plus a **CNN that classifies dog skin diseases** from a photo.
- **4 roles with RBAC**: visitor, volunteer, association and admin.

## Screenshots

| | |
|---|---|
| ![](docs/screenshots/01-app-overview.png) | ![](docs/screenshots/02-report-animal-in-danger.png) |
| ![](docs/screenshots/03-adoption.png) | ![](docs/screenshots/04-ai-chatbot-diagnostic.png) |
| ![](docs/screenshots/05-invoices-claims.png) | ![](docs/screenshots/08-architecture.png) |

## Tech stack

| Layer | Technologies |
|---|---|
| Mobile | React Native 0.74, Expo 51, TypeScript, React Navigation, TanStack Query, Axios, NativeWind |
| Backend | FastAPI, Python, SQLAlchemy, Alembic, Pydantic, JWT (python-jose), bcrypt, APScheduler |
| Database | PostgreSQL (Neon cloud) |
| AI | TensorFlow / Keras (MobileNet V2 transfer learning), LLM chat API |

The backend is layered as **routes → services → repositories → ORM models**, with role-based permissions enforced on each endpoint.

## AI model: dog skin-disease classification

- Dataset: 4,315 images in 6 classes (demodicosis, dermatitis, fungal infections, healthy, hypersensitivity, ringworm), split 70/20/10.
- 3 architectures compared: MobileNet V2, VGG19 and Inception ResNet V2, all pretrained on ImageNet.
- **Selected model: MobileNet V2, with 90.58% validation accuracy.** It is light enough for a mobile backend.

![CNN results](docs/screenshots/06-cnn-model-results.png)

- Trained model: [`model ia/best_final.keras`](model%20ia/)
- Training notebook: [`model ia/notebook/dog_skin_disease_cnn.ipynb`](model%20ia/notebook/)
- The image dataset is not included in this repository.

## Project structure

```
├── App.tsx, navigation/        # app entry and navigation
├── screens/                    # app screens (reports, adoptions, invoices, claims, profile…)
├── components/                 # UI components (AI assistant, skin diagnosis, image upload…)
├── hooks/, services/, utils/   # API client, auth context, notifications, helpers
├── backend/
│   ├── app/api/v1/endpoints/   # REST endpoints
│   ├── app/services/           # business logic (incl. ai_service.py)
│   ├── app/repositories/       # data access
│   ├── app/models/, schemas/   # SQLAlchemy models, Pydantic schemas
│   ├── migrations/             # Alembic migrations
│   └── tests/                  # unit and integration tests
└── model ia/                   # trained CNN model and notebook
```

## Run it locally

**Backend**

```bash
cd backend
python -m venv .venv && .venv\Scripts\activate   # Windows (use source .venv/bin/activate on Linux/macOS)
pip install -r requirements.txt tensorflow groq
cp .env.example .env                               # then fill in DATABASE_URL and SECRET_KEY
python run_server.py                               # starts the API on port 8000
```

**Mobile app**

```bash
npm install
cp .env.example .env    # set EXPO_PUBLIC_API_URL to your computer's IP, e.g. http://192.168.1.10:8000
npx expo start          # scan the QR code with Expo Go
```

To create an admin account: `ADMIN_EMAIL=... ADMIN_PASSWORD=... python backend/create_admin.py`

## Notes

- In this version of the code, the chatbot uses the Groq API (`GROQ_API_KEY`). Without a key, it falls back to built-in answers.
- All data shown in the screenshots is test data.
- The full project report (75 pages, in French) covers the requirements analysis, UML design, implementation and results.
