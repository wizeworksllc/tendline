# subscription_id and operator_object_id are passed on the command line
# (README.md), so no account identifier is committed.
environment_set     = "nonprod"
location            = "centralus"
github_environments = ["dev", "staging"]
monthly_budget      = 150

github_subject_prefix = "repo:wizeworksllc@350084568/tendline@1492304692"
