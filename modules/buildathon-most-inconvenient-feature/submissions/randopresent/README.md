# RandoPresent

## Team members
| Name | Email | CMS ID |
|------|-------|--------|
| Uswa Khan | ukhan.msaias25seecs@seecs.edu.pk | 538469 |
| Fizza Zehra | fizzazehra.0332@gmail.com | 538486 |



## Project
**RandoPresent** is an attendance system that ignores whether students actually showed up. Upload a CSV (or add students by hand), press **Mark**, and it randomly marks each student present or absent, then locks the result forever. You can also switch on bias against a chosen gender or age range, because fairness is inconvenient.

## How to run
1. Install Python 3 and Flask: `pip install flask`
2. Run: `python app.py`
3. Open http://localhost:5000
4. Upload `students.csv` (columns: `name,id,gender,age`) or add students manually, optionally set bias, then click **Mark**.

## Deployed link
https://randopresent.onrender.com/
