# SemiTec platforms

The platform bar above the main menu gives visitors a place to switch between SemiTec sites. The local design keeps `semitec.org` active and displays **SemiTecAcademy** and **SemitecExplore** as planned destinations without links. Link each label after its platform is available. The layout takes inspiration from [IEEE’s utility bar](https://r4.ieee.org/sem/wp-content/uploads/sites/6/2023/08/2023_08_WL_final.pdf#page=15).

| Host | Role | Deployment |
| --- | --- | --- |
| `semitec.org` | Foundation site, Blog and Publications | Keep the static website on its existing deployment. It reads published records through the ERP’s site API. |
| `academy.semitec.org` | Academy courses and learning tools | Use a separate deployment with its own frontend and services, storage and release pipeline as needed. Serve media through a CDN and keep course progress with the Academy service. |
| `explore.semitec.org` | Browse public SemiTec reports, publications and community work by topic | Deploy the searchable catalogue separately. Start with an index of approved public content and use a scheduled sync or a background queue to refresh it. Serve searches from the index. |

Give Academy and Explore separate resource budgets, health checks and rollbacks. Exploring the catalogue or downloading course content should keep working during a foundation website release. A traffic spike or a slow indexing job on one platform should have limited impact on the others. Keep credentials and write access scoped to the services that own the data. The ERP remains the editorial system of record; Explore should index published records only and remove them when withdrawn.

When adding a live platform, provision its DNS and HTTPS, verify its public entry point and deployment rollback, then enable its link in the platform bar. Keep shared branding and the three destinations consistent across the sites. Each site's main navigation should describe what people can do there.
