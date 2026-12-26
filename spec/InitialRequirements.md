Spotter AI is an AI based tool that helps user in Managing there fitness goals

## Login Flow
1. Currently we are using a username password flow only so the user is asked to enter there username and password or a signup option
2. For signup we need there First Name,Last Name,email, phone number(optional), a username, a password with certain strength like numbers and special characters
3. Once the user logs in based on if they have completed the intial questionnaire or not and if a plan is completed for them or not we should redirect them to appropriate screen

## Requirements
1. After the first login user is asked a few questions There Age, Height, Weight, Goals (Muscle Building, Fat Loss, Full Body Transformation), Any past injuries, How much days are they planning to workout and how many hours in a day.
2. After entering all the details we curate two things for the user. First is a specific workout out routine based on there requirements and the workout routine should be provided on the basis of trusted sources so any web search call uses the specified sources and second is a diet plan based on there food preferences Veg, Non Veg, Eggiterians, Vegans 
3. Once the plan is generated the user is allowed to do back and forth like if they want any changes in the plan or if they see any issue with the generated plans so basically like it would ask the user to confirm if they are ok with the generated workout plan.
4. Then same thing as point 3 happens with Diet Plan
5. Workout plan should be build for an entire week based on the details user provides.
6. Once the plan is finalized we create a tracker for the user based on that from when they want to start. And then we store the data or the plan in the database using our Api's or tools.
7. Then whenver the user opens the App they should see there today's workout plan and they should be able to update the progress regarding what they did they should be able to speak to an Agent using voice and tell what all things they did or they can update the tracker manually.
8. We should maintain some sort of a streak tracker as well that shows the users that they have completed 5 days or 10 days or month without breaking the streak.
9. Whenever the user completes today's plan or workout routine. The Agent should think  based on there progress if anything needs to be updated on there plan or routine.
10. We should also show a tentative calorie burnout based on the workout they did today

## Additional Details
1. This project is being built for Sarvam Year End Hackathon so we would be using Sarvam's Token factory and will choose an appropriate model that would be good enough for our use case
2. We would also try to use Sarvam's voice capability for voice agents
3. Try using Sarvam's 105B parameter model for reasoning and tool calling 
4. This can be done later on as well but for sources I am giving few links and a PDF that can be our source of truth for generating plans probably we can create a few rules out of this or figure something out on how to use these sources for generating plans
5. We can use Postgres as DB I already have it installed in the system just check once and tell me how we can deploy or use an instance for free somewhere.
<HowToTrain>
https://doi.org/10.1249/MSS.0000000000003897
</HowToTrain>

<WeeklyMinimums>
https://www.who.int/initiatives/behealthy/physical-activity
</WeeklyMinimums>

<ExerciseList>
https://github.com/yuhonas/free-exercise-db
</ExerciseList>