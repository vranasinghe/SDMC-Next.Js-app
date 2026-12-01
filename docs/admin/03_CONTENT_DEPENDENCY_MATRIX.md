# 03 — Content dependency matrix

Every public route reads content through `getContent()` (`src/server/publishing/content.ts`, one
database read per request) and the query helpers in `src/config/repositories.ts`. `getContent()`
builds the same `Content` object the static build produced, from **published database revisions**
plus the developer-controlled static configuration (`src/server/publishing/public-content.ts`).
The components keep their props.

| Existing component | Existing data source | Database source (published revision) | Admin editor | Affected public routes |
|---|---|---|---|---|
| `home/sections/ServicesSection` + `ServiceCategoryCard` | `services.json → categories` | `ServiceCategory` (live), counted against published `Service` | Services → Categories | `/` |
| `home/sections/IndustriesSection` + `IndustryCard` | `industries.json` | `Industry` | Industries | `/` |
| `home/sections/ConsultantsSection` | `consultants.json` | `Consultant` | Consultants | `/` |
| `home/sections/FaqConsultationSection → FaqList` | `faqs.json` (with `{{ }}` placeholders) | `Faq` (no service) | FAQs | `/` |
| `home/sections/KnowledgeCentreSection` | `articles.json` | `Article` + `ArticleCategory` | Knowledge Centre | `/` |
| `modules/consultation → ConsultationForm` (service `<select>`) | `services.json` | published `Service` grouped by `ServiceCategory` | Services | `/`, `/consultation`, `/contact` |
| `services/ServicesCatalogue` + `CategoryFilter` | `services.json` | `ServiceCategory` + published `Service` | Services, Categories | `/services` |
| `services/ServiceDetail` | `services.json` + `service-details.json` (+ `photography.json` `service-<slug>`) | `Service` (+ `MediaAsset` image, else the original photograph) | Services | `/services/[slug]` |
| `ServiceDetail → FaqList` | `service-details.json → faqs` | `Faq` linked to the service | FAQs (service filter) | `/services/[slug]` |
| `ServiceDetail → related services` | derived rule in `buildContent` | `Service.relatedServices` when set, else the same derived rule | Services | `/services/[slug]` |
| `industries/IndustriesPage` | `industries.json` | `Industry` + its published related services | Industries | `/industries` |
| `about/AboutPage → ConsultantCard`, expertise list | `consultants.json`, categories | `Consultant`, `ServiceCategory` | Consultants, Categories | `/about` |
| `contact/ContactPage` consultant block | `consultants.json` | `Consultant` | Consultants | `/contact` |
| `knowledge-centre/KnowledgeCentre` + `KnowledgeFilter` (search and category filter) | `articles.json` | `Article`, `ArticleCategory` | Knowledge Centre | `/knowledge-centre` |
| `knowledge-centre/ArticleDetail` | `articles.json` | `Article` (structured body) | Knowledge Centre | `/articles/[slug]` |
| `layout/Header` services dropdown, `layout/Footer` category links | categories | `ServiceCategory` with ≥ 1 published service | Categories | every page |
| `lib/seo/structuredData` (Service node) | services | published `Service` | Services | `/services/[slug]` |
| `app/sitemap.xml` (`allPages`) | services + articles | published `Service` + `Article` | Services, Knowledge Centre | `/sitemap.xml` (production) |
| `config/pages.ts → resolveServicePage / resolveArticlePage` | services, articles | published records | — | metadata of the two dynamic routes |

## Content that stays static (developer-controlled, not editable in the admin panel)

`site`, `brand`, `contact`, `navigation`, `seo`, `home` (hero, marketing copy), `about`, `forms`,
`legal`, `photography` (the existing responsive photographs) and page front-matter. Homepage and
About copy are deliberately **not** editable (scope rule). Their services, industries,
consultants, FAQs and articles come from the shared published records above.

## Placeholder handling

- FAQ answers keep the `{{ contact.telephone.display }}` placeholders. They are validated when saved (only known configuration paths) and resolved when rendered, so a change of phone number still has a single source.
- Category and industry SVG placeholders stay as `imagePath` with `imageIsPlaceholder = true` until the owner selects an approved image.
- The consultant keeps the placeholder SVG and initials fallback until an approved portrait is selected.
