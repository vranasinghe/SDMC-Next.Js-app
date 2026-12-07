# Complexity scan

Rules: complexity > 12, max-depth > 4, max-lines-per-function > 80 (blank and comment lines skipped).
Command: `npx eslint -c <temporary config outside the repository> --format json src` (read-only, typescript-eslint parser, 219 files).

| Rule | Location | Measurement |
|---|---|---|
| complexity | src/app/admin/(panel)/account/actions.ts:25 | Async function 'changePasswordAction' has a complexity of 13. |
| max-lines-per-function | src/app/admin/(panel)/activity/page.tsx:19 | Async function 'ActivityPage' has too many lines (84). |
| complexity | src/app/admin/(panel)/activity/page.tsx:19 | Async function 'ActivityPage' has a complexity of 21. |
| max-lines-per-function | src/app/admin/(panel)/faqs/page.tsx:23 | Async function 'FaqsPage' has too many lines (95). |
| complexity | src/app/admin/(panel)/faqs/page.tsx:23 | Async function 'FaqsPage' has a complexity of 21. |
| complexity | src/app/admin/(panel)/knowledge-centre/ArticleEditor.tsx:44 | Function 'ArticleEditor' has a complexity of 16. |
| max-lines-per-function | src/app/admin/(panel)/knowledge-centre/BodyField.tsx:23 | Function 'BodyField' has too many lines (89). |
| complexity | src/app/admin/(panel)/knowledge-centre/categories/ArticleCategoryEditor.tsx:31 | Function 'ArticleCategoryEditor' has a complexity of 13. |
| max-lines-per-function | src/app/admin/(panel)/knowledge-centre/page.tsx:19 | Async function 'ArticlesPage' has too many lines (83). |
| complexity | src/app/admin/(panel)/knowledge-centre/page.tsx:19 | Async function 'ArticlesPage' has a complexity of 14. |
| max-lines-per-function | src/app/admin/(panel)/media/MediaPicker.tsx:18 | Function 'MediaPicker' has too many lines (83). |
| max-lines-per-function | src/app/admin/(panel)/page.tsx:32 | Async function 'DashboardPage' has too many lines (171). |
| complexity | src/app/admin/(panel)/services/ServiceEditor.tsx:43 | Function 'ServiceEditor' has a complexity of 14. |
| complexity | src/app/admin/(panel)/services/categories/CategoryEditor.tsx:36 | Function 'CategoryEditor' has a complexity of 16. |
| max-lines-per-function | src/app/admin/(panel)/services/page.tsx:20 | Async function 'ServicesPage' has too many lines (98). |
| complexity | src/app/admin/(panel)/services/page.tsx:20 | Async function 'ServicesPage' has a complexity of 15. |
| complexity | src/app/admin/login/LoginForm.tsx:9 | Function 'LoginForm' has a complexity of 14. |
| max-lines-per-function | src/components/admin/editor/EditorShell.tsx:36 | Function 'EditorShell' has too many lines (87). |
| complexity | src/components/admin/editor/EditorShell.tsx:36 | Function 'EditorShell' has a complexity of 38. |
| max-lines-per-function | src/components/admin/shell/ShellFrame.tsx:24 | Function 'ShellFrame' has too many lines (118). |
| complexity | src/components/layout/NavigationLoader.tsx:49 | Function 'onClick' has a complexity of 17. |
| complexity | src/components/media/Photograph.tsx:11 | Function 'Photograph' has a complexity of 13. |
| complexity | src/config/pages.ts:84 | Function 'resolvePage' has a complexity of 16. |
| complexity | src/config/repositories.ts:209 | Arrow function has a complexity of 20. |
| complexity | src/config/rules.ts:36 | Function 'checkRules' has a complexity of 56. |
| complexity | src/config/rules.ts:128 | Function 'articleRules' has a complexity of 15. |
| max-lines-per-function | src/modules/about/AboutPage.tsx:17 | Function 'AboutPage' has too many lines (105). |
| max-lines-per-function | src/modules/consultation/ConsultationForm.tsx:35 | Function 'ConsultationForm' has too many lines (153). |
| complexity | src/modules/consultation/validation.ts:37 | Function 'checkField' has a complexity of 20. |
| max-lines-per-function | src/modules/services/ServiceDetail.tsx:24 | Function 'ServiceDetail' has too many lines (130). |
| complexity | src/server/account/account.ts:37 | Function 'describeDevice' has a complexity of 13. |
| complexity | src/server/media/process.ts:21 | Async function 'processImage' has a complexity of 15. |
| complexity | src/server/publishing/engine.ts:175 | Async function 'currentLabel' has a complexity of 15. |
| max-lines-per-function | src/server/publishing/public-content.ts:29 | Async function 'loadPublishedContent' has too many lines (145). |
| complexity | src/server/publishing/public-content.ts:29 | Async function 'loadPublishedContent' has a complexity of 17. |
| max-lines-per-function | src/server/seed/import-config.ts:25 | Async function 'importConfig' has too many lines (96). |
| max-lines-per-function | src/server/seed/import-config.ts:29 | Async arrow function has too many lines (91). |
| complexity | src/server/seed/import-config.ts:29 | Async arrow function has a complexity of 27. |
| complexity | src/server/storage/driver.ts:77 | Function 'driverFromEnv' has a complexity of 15. |
