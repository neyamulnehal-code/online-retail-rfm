# Online retail: which customers to win back

A Kaggle notebook and a website that shows its results. The site is plain HTML, CSS and JavaScript and runs from the notebook's CSV files, so it needs no server.

```
docs/       the website (GitHub Pages serves this folder)
notebook/   the Kaggle notebook
```

## What the page can do
- Pick a segment, sort the customer list, set a minimum number of orders and download the list as CSV. The headline count updates with your choices.
- Click a segment in the revenue chart to put it in the list.
- Switch the monthly chart between revenue, orders and active customers, and between all months and the last 12. Move over it or use the arrow keys to read each month.
- Choose how many months the cohort retention table shows, and include or leave out the first cohort in the average.
- Pick an accent color (remembered in the visitor's browser).

## Data
Online Retail II (UCI): real transactions of a UK online gift-ware retailer, December 2009 to December 2011. On Kaggle: `mashlyn/online-retail-ii-uci`. Cleaning removes duplicates, cancellations, non-positive quantity or price and non-product codes, and the notebook prints how many rows each step removed. The latest partial month is dropped from the monthly chart.

## Re-run it
1. Import `notebook/02_retail_rfm_cohorts.ipynb` on Kaggle and add the dataset with *Add Input*.
2. Internet off, then *Save Version > Save and Run All*. The last cell writes `project2_outputs.zip`.
3. Put these files in `docs/data/`: `site_monthly_sales.csv`, `site_segment_summary.csv`, `site_top_countries.csv`, `site_cohort_retention.csv`, `site_rfm_customers.csv`, `findings_2.txt`.
4. Test locally: `cd docs && python -m http.server 8000`, then open http://localhost:8000.

## Publish
Settings > Pages > *Deploy from a branch* > `main` > `/docs`. Edit `docs/config.js` to add your GitHub and notebook links.

## Limit
One UK gift-ware retailer, many of whose customers are wholesalers, so segment sizes will not match a typical consumer shop.
