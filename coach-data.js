// The CreasePad (creasepad.html) reads this file. Edit it to change what the TV Channel plays and which events are listed.
// Workshop dates are not here: they live in stream/sessions.js. The Practice Design talk and podcast episodes live in media-data.js.
window.GRP_COACH = {
  // A channel shows only when it has at least one video. yt: the YouTube id. file: a video on this site, with its still. fit: how the cover picture is cropped (CSS transform).
  channels: [
    { name: "Practice Design", videos: [{ yt: window.GRP_MEDIA.featured.youtube, title: window.GRP_MEDIA.featured.title, who: window.GRP_MEDIA.featured.who, fit: "scale(1.52) translate(-10.5%, -8.5%)" }] },
    { name: "Workshops", videos: [{ file: "stream/workshop-loop.mp4", still: "stream/workshop-loop.jpg", title: "", who: "" }] }
  ],
  // from and to: "YYYY-MM-DD". An event drops off the list the day after it ends.
  events: [
    { from: "2027-03-17", to: "2027-03-19", name: "Motor Skills Acquisition Conference", place: "Lohja, Finland", url: "https://www.kolmekampusta.fi/en/events/motor-skills-acquisition-conference-2027" },
    { from: "2027-06-04", to: "2027-06-04", name: "Sport Movement Skill Conference", place: "Inver Grove Heights, Minnesota", url: "https://www.eventbrite.com/e/sport-movement-skill-conference-2027-tickets-2005571720003" }
  ]
};
