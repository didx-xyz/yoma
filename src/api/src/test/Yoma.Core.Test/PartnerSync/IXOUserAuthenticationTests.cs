using Flurl.Http;
using Flurl.Http.Newtonsoft;
using Flurl.Http.Testing;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using Newtonsoft.Json.Linq;
using Xunit;
using Yoma.Core.Domain.Core;
using Yoma.Core.Domain.Core.Interfaces;
using Yoma.Core.Domain.Core.Models;
using Yoma.Core.Domain.Lookups.Interfaces;
using Yoma.Core.Domain.Opportunity.Interfaces.Lookups;
using Yoma.Core.Domain.PartnerSync;
using Yoma.Core.Domain.PartnerSync.Models;
using Yoma.Core.Domain.PartnerSync.Validators;
using Yoma.Core.Infrastructure.IXO.PartnerSync.Client;
using Yoma.Core.Infrastructure.IXO.PartnerSync.Interfaces;
using Yoma.Core.Infrastructure.IXO.PartnerSync.Models;

namespace Yoma.Core.Test.PartnerSync
{
  public class IXOUserAuthenticationTests
  {
    #region Class Variables
    private const string AccessUrl = "https://ixo.example.test/users/access";
    #endregion

    #region Tests
    [Theory]
    [InlineData(null, " +27820000001 ")]
    [InlineData("", " +27820000001 ")]
    [InlineData("  ", " +27820000001 ")]
    [InlineData("user@example.com", " +27820000001 ")]
    [InlineData("user@example.com", null)]
    public async Task Authenticate_WithOrWithoutEmail_PostsProfileAndReturnsTokenizedUrl(string? email, string? phoneNumber)
    {
      using var http = new HttpTest().WithSettings(settings => settings.JsonSerializer = new NewtonsoftJsonSerializer());
      var client = CreateClient(true);
      var request = CreateRequest(email);
      request.PhoneNumber = phoneNumber;
      http.RespondWithJson(new
      {
        token = "test/token?value",
        tokenType = "bearer",
        expiresIn = 60,
        partnerUserId = " ixo-user ",
        autoLoginUrlPattern = "https://jambo.example.test/login?token={token}&opportunity={opportunityId}"
      });

      var result = await client.Authenticate(request);

      http.ShouldHaveCalled(AccessUrl).WithVerb(HttpMethod.Post)
        .WithHeader("Authorization", "Bearer test-auth").Times(1);
      var body = JObject.Parse(Assert.Single(http.CallLog).RequestBody);
      Assert.Equal("opportunity/1", (string?)body["opportunityExternalId"]);
      var profile = Assert.IsType<JObject>(body["profile"]);
      Assert.Equal(request.UserId.ToString(), (string?)profile["userId"]);
      Assert.Equal(request.Username, (string?)profile["username"]);
      Assert.Equal("Test", (string?)profile["firstName"]);
      Assert.Equal("User", (string?)profile["surname"]);
      Assert.Equal("ZA", (string?)profile["country"]);
      Assert.Equal(email?.Trim(), (string?)profile["email"]);
      Assert.Equal(phoneNumber?.Trim(), (string?)profile["mobile"]);
      if (email == null) Assert.Null(profile.Property("email"));
      if (phoneNumber == null) Assert.Null(profile.Property("mobile"));
      Assert.Null(profile.Property("emailConfirmed"));
      Assert.Null(profile.Property("phoneNumberConfirmed"));
      Assert.Equal("https://jambo.example.test/login?token=test%2Ftoken%3Fvalue&opportunity=opportunity%2F1", result.URL);
      Assert.NotNull(result.UserSyncInfo);
      Assert.Equal(SyncPartner.IXO, result.UserSyncInfo.Partner);
      Assert.Equal("ixo-user", result.UserSyncInfo.ExternalId);
      Assert.NotNull(result.UserSyncInfo.DateLastRedirect);
    }

    [Fact]
    public async Task Authenticate_WhenSyncDisabled_DoesNotCallPartner()
    {
      using var http = new HttpTest();
      var request = CreateRequest(null);

      var result = await CreateClient(false).Authenticate(request);

      Assert.Equal(request.EntitySyncInfo.URL, result.URL);
      Assert.Empty(http.CallLog);
    }

    [Fact]
    public async Task Authenticate_PhoneOnlyUser_RejectsMissingResponseToken()
    {
      using var http = new HttpTest().WithSettings(settings => settings.JsonSerializer = new NewtonsoftJsonSerializer());
      http.RespondWithJson(new
      {
        tokenType = "bearer",
        expiresIn = 60,
        partnerUserId = "ixo-user",
        autoLoginUrlPattern = "https://jambo.example.test/login?token={token}&opportunity={opportunityId}"
      });

      var error = await Assert.ThrowsAsync<InvalidOperationException>(() => CreateClient(true).Authenticate(CreateRequest(null)));

      Assert.Contains("token is required", error.Message);
      http.ShouldHaveCalled(AccessUrl).Times(1);
    }
    #endregion

    #region Private Members
    private static SyncRequestUserAuthentication CreateRequest(string? email) => new()
    {
      UserId = Guid.NewGuid(),
      Username = string.IsNullOrWhiteSpace(email) ? "+27820000001" : email,
      Email = email,
      PhoneNumber = " +27820000001 ",
      FirstName = "Test",
      Surname = "User",
      Country = new Domain.Lookups.Models.Country { CodeAlpha2 = "ZA", Name = "South Africa" },
      EntitySyncInfo = new SyncInfoEntityPartner
      {
        Partner = SyncPartner.IXO,
        EntityType = EntityType.Opportunity,
        ExternalId = "opportunity/1",
        URL = "https://jambo.example.test/opportunity/1"
      }
    };

    private static IXOClient CreateClient(bool syncEnabled)
    {
      var environment = new Mock<IEnvironmentProvider>();
      environment.SetupGet(o => o.Environment).Returns(Domain.Core.Environment.Staging);
      var auth = new Mock<IIXOAuthService>();
      auth.Setup(o => o.GetAuthHeader()).ReturnsAsync(new KeyValuePair<string, string>("Authorization", "Bearer test-auth"));

      return new IXOClient(NullLogger<IXOClient>.Instance, environment.Object,
        Options.Create(new AppSettings
        {
          PartnerSyncEnabledEnvironments = new() { [SyncPartner.IXO.ToString()] = syncEnabled ? "Staging" : null }
        }),
        Options.Create(new IXOPartnerSyncOptions
        {
          BaseUrl = "https://ixo.example.test",
          UserAccessPath = "users/access",
          RequestTimeoutSeconds = 30
        }),
        Mock.Of<IRepositoryBatched<Opportunity>>(), Mock.Of<IOpportunityTypeService>(),
        Mock.Of<ICustomFieldDefinitionService>(), Mock.Of<IOpportunityCategoryService>(),
        Mock.Of<ICountryService>(), Mock.Of<ILanguageService>(), Mock.Of<ISkillService>(),
        Mock.Of<ITimeIntervalService>(), Mock.Of<IEngagementTypeService>(), auth.Object,
        new SyncFilterPullEntityValidator(), new SyncFilterPullVerificationValidator());
    }
    #endregion
  }
}
