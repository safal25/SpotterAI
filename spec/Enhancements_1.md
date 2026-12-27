## Description
These are the enhancements that are required for the diet plan feature in the app

## Requirements
1. So currently the diet plan builds up on the ICMR guidelines only as specified in @spec\Requirements_1.md. But as a result of testing it has been found that just following this guidelines builds too much of typical Indian diet which is not very interesting for a Young working professional who are the target users for the application.
2. We need to consider other sources so that we can provide a bit of a mordern diet along with the ICMR guideline diet so that the users don't reject the plans outright as they look like a typical Indian diet.
3. Another enhancement that is needed is inclusion of Whey Protien in the diet if the user wants to consume it that can be added as an extra question if they are not allergic and they want to include Whey Protien in there diet.
4. Along with that the current diet plan does not give them a caloric and macro break down of there diet we need that too. Protien, carbs, fats and the calories they are gonna have
5. Based on the height, weight, age and gender we want to calculate there calories burned at rest using the formulae below and give them a diet accordingly 
    Men: 10 × weight (kg) + 6.25 × height (cm) − 5 × age + 5
    Women: 10 × weight (kg) + 6.25 × height (cm) − 5 × age − 161
    This formulae comes for Mifflin-St Jeor equation mentioned in "https://www.sciencedirect.com/science/article/abs/pii/S0002916523166986?via%3Dihub"


## Additional Sources that we can look at
Protien and Exercise - https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/
Diet and Body Compositions - https://pmc.ncbi.nlm.nih.gov/articles/PMC5470183/4
https://www.dietitians.ca/DietitiansOfCanada/media/Documents/Resources/noap-position-paper.pdf?ext=.pdf